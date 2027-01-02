import * as React from "react";

import { CustomerPortalButton } from "@/components/forms/customer-portal-button";
import {
  GlassCard,
  GlassCardContent,
  GlassCardDescription,
  GlassCardFooter,
  GlassCardHeader,
  GlassCardTitle
} from "@/components/ui/glass-card";
import { formatDate } from "@/lib/utils";
import { UserSubscriptionPlan } from "types";

interface BillingInfoProps extends React.HTMLAttributes<HTMLFormElement> {
  userSubscriptionPlan: UserSubscriptionPlan;
}

export function BillingInfo({ userSubscriptionPlan }: BillingInfoProps) {
  const {
    title,
    description,
    stripeCustomerId,
    isPaid,
    isCanceled,
    stripeCurrentPeriodEnd,
  } = userSubscriptionPlan;

  return (
    <GlassCard>
      <GlassCardHeader>
        <GlassCardTitle>Subscription Plan</GlassCardTitle>
        <GlassCardDescription>
          You are currently on the <strong>{title}</strong> plan.
        </GlassCardDescription>
      </GlassCardHeader>
      <GlassCardContent>{description}</GlassCardContent>
      <GlassCardFooter className="flex flex-col items-center space-y-2 border-t bg-accent py-2 md:flex-row md:justify-between md:space-y-0">
        {isPaid ? (
          <p className="text-sm font-medium text-muted-foreground">
            {isCanceled
              ? "Your plan will be canceled on "
              : "Your plan renews on "}
            {formatDate(stripeCurrentPeriodEnd)}.
          </p>
        ) : null}

        {isPaid && stripeCustomerId ? (
          <CustomerPortalButton userStripeId={stripeCustomerId} />
        ) : (
          <p className="text-sm text-muted-foreground">
            All tools are free to use right now. No paid plan is offered.
          </p>
        )}
      </GlassCardFooter>
    </GlassCard>
  );
}
