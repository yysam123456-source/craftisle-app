import Stripe from "stripe";

import { env } from "../../../../env.mjs";
import { prisma } from "../../../../lib/db";
import { stripe } from "../../../../lib/stripe";

export async function POST(req: Request) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return new Response("Stripe webhook secret not configured", { status: 500 });
  }

  const body = await req.text();
  // 原来用 next/headers 的 headers() 隐式拿请求头，Workers 里没有这个隐式上下文，
  // 而且 route handler 本来就持有 req，直接读即可。
  const signature = req.headers.get("Stripe-Signature") as string;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (error: any) {
    return new Response(`Webhook Error: ${error.message}`, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    // Retrieve the subscription details from Stripe.
    const subscription = await stripe.subscriptions.retrieve(
      session.subscription as string,
    );

    // Update the user stripe info in our database.
    // TODO: Phase 3 - Add stripeSubscriptionId field to User model
    await prisma.user.update({
      where: {
        id: session?.metadata?.userId,
      },
      data: {
        // stripeSubscriptionId: subscription.id,  // TODO: Add field to schema
        stripeCustomerId: subscription.customer as string,
        stripePriceId: subscription.items.data[0].price.id,
        stripeCurrentPeriodEnd: new Date(
          subscription.current_period_end * 1000,
        ),
      },
    });
  }

  if (event.type === "invoice.payment_succeeded") {
    const session = event.data.object as Stripe.Invoice;

    // If the billing reason is not subscription_create, it means the customer has updated their subscription.
    // If it is subscription_create, we don't need to update the subscription id and it will handle by the checkout.session.completed event.
    if (session.billing_reason != "subscription_create") {
      // Retrieve the subscription details from Stripe.
      const subscription = await stripe.subscriptions.retrieve(
        session.subscription as string,
      );

      // TODO: Phase 3 - Add stripeSubscriptionId field to User model
      // Update by user ID instead of subscription ID
      if (session.customer) {
        const user = await prisma.user.findFirst({
          where: { stripeCustomerId: session.customer as string },
        });
        
        if (user) {
          await prisma.user.update({
            where: { id: user.id },
            data: {
              stripePriceId: subscription.items.data[0].price.id,
              stripeCurrentPeriodEnd: new Date(
                subscription.current_period_end * 1000,
              ),
            },
          });
        }
      }
    }
  }

  return new Response(null, { status: 200 });
}
