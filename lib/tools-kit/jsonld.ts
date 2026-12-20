/**
 * JSON-LD structured-data builder.
 *
 * Ten hand-written templates (no schema-dts dependency): Article, Product,
 * FAQPage, Organization/LocalBusiness, BreadcrumbList, Event, Recipe, HowTo,
 * Person and VideoObject. The user edits a plain `key: value` block, which
 * keeps the generator usable without a form builder yet still validates the
 * required fields and tells you what is missing.
 *
 * Required fields marked here mirror what Google's rich-result documentation
 * asks for; anything beyond that is optional.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type JsonLdKind =
  | "Article"
  | "Product"
  | "FAQPage"
  | "Organization"
  | "LocalBusiness"
  | "BreadcrumbList"
  | "Event"
  | "Recipe"
  | "HowTo"
  | "Person"
  | "VideoObject";

export interface JsonLdField {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  hint?: string;
}

export interface JsonLdTemplate {
  kind: JsonLdKind;
  label: string;
  fields: JsonLdField[];
}

export const JSONLD_TEMPLATES: JsonLdTemplate[] = [
  {
    kind: "Article",
    label: "Article / BlogPosting",
    fields: [
      { key: "headline", label: "Headline", placeholder: "How to run JSON-LD tests", required: true },
      { key: "description", label: "Description", placeholder: "One sentence summary", required: true },
      { key: "author", label: "Author name", placeholder: "Alex Rivera", required: true },
      { key: "url", label: "Canonical URL", placeholder: "https://example.com/blog/post" },
      { key: "image", label: "Image URL", placeholder: "https://example.com/cover.jpg" },
      { key: "datePublished", label: "Published (ISO date)", placeholder: "2026-01-15" },
      { key: "dateModified", label: "Modified (ISO date)", placeholder: "2026-02-01" },
      { key: "publisher", label: "Publisher name", placeholder: "Example Media" },
    ],
  },
  {
    kind: "Product",
    label: "Product",
    fields: [
      { key: "name", label: "Product name", placeholder: "Ceramic pour-over kettle", required: true },
      { key: "description", label: "Description", placeholder: "What the product is" },
      { key: "image", label: "Image URL" },
      { key: "brand", label: "Brand" },
      { key: "sku", label: "SKU" },
      { key: "price", label: "Price", placeholder: "39.00", required: true },
      { key: "currency", label: "Currency (ISO 4217)", placeholder: "USD", required: true },
      { key: "availability", label: "Availability", placeholder: "InStock" },
      { key: "url", label: "Product URL" },
      { key: "ratingValue", label: "Rating value (1-5)" },
      { key: "reviewCount", label: "Review count" },
    ],
  },
  {
    kind: "FAQPage",
    label: "FAQ page",
    fields: [
      {
        key: "faq",
        label: "Questions",
        required: true,
        hint: "One per line as: Question? | Answer",
        placeholder: "Is JSON-LD required? | No, it is recommended for rich results.",
      },
    ],
  },
  {
    kind: "Organization",
    label: "Organization / LocalBusiness",
    fields: [
      { key: "name", label: "Organization name", required: true },
      { key: "url", label: "Website URL", required: true },
      { key: "logo", label: "Logo URL" },
      { key: "telephone", label: "Phone" },
      { key: "address", label: "Street address" },
      { key: "locality", label: "City" },
      { key: "region", label: "Region / state" },
      { key: "postalCode", label: "Postal code" },
      { key: "country", label: "Country code", placeholder: "US" },
      { key: "sameAs", label: "Profiles", hint: "Comma separated profile URLs" },
    ],
  },
  {
    kind: "BreadcrumbList",
    label: "Breadcrumb",
    fields: [
      {
        key: "items",
        label: "Breadcrumb trail",
        required: true,
        hint: "One per line as: Name | URL",
        placeholder: "Home | https://example.com/\nBlog | https://example.com/blog",
      },
    ],
  },
  {
    kind: "Event",
    label: "Event",
    fields: [
      { key: "name", label: "Event name", required: true },
      { key: "startDate", label: "Start date (ISO)", placeholder: "2026-03-01T18:00:00Z", required: true },
      { key: "endDate", label: "End date (ISO)" },
      { key: "location", label: "Location name", required: true },
      { key: "address", label: "Street address" },
      { key: "description", label: "Description" },
      { key: "url", label: "Event URL" },
      { key: "price", label: "Ticket price" },
      { key: "currency", label: "Currency", placeholder: "USD" },
    ],
  },
  {
    kind: "Recipe",
    label: "Recipe",
    fields: [
      { key: "name", label: "Recipe name", required: true },
      { key: "description", label: "Description" },
      { key: "image", label: "Image URL" },
      { key: "author", label: "Author" },
      { key: "prepTime", label: "Prep time (ISO 8601 duration)", placeholder: "PT15M" },
      { key: "cookTime", label: "Cook time", placeholder: "PT30M" },
      { key: "recipeYield", label: "Servings", placeholder: "4" },
      { key: "recipeIngredient", label: "Ingredients", hint: "One per line or comma separated" },
      { key: "recipeInstructions", label: "Instructions", hint: "One step per line" },
    ],
  },
  {
    kind: "HowTo",
    label: "HowTo",
    fields: [
      { key: "name", label: "Title", required: true },
      { key: "description", label: "Description" },
      { key: "totalTime", label: "Total time (ISO 8601 duration)", placeholder: "PT10M" },
      { key: "image", label: "Image URL" },
      { key: "steps", label: "Steps", required: true, hint: "One per line as: Step name | Step text" },
    ],
  },
  {
    kind: "Person",
    label: "Person",
    fields: [
      { key: "name", label: "Full name", required: true },
      { key: "jobTitle", label: "Job title" },
      { key: "url", label: "Website" },
      { key: "sameAs", label: "Profiles", hint: "Comma separated profile URLs" },
      { key: "image", label: "Image URL" },
    ],
  },
  {
    kind: "VideoObject",
    label: "VideoObject",
    fields: [
      { key: "name", label: "Video title", required: true },
      { key: "description", label: "Description", required: true },
      { key: "thumbnailUrl", label: "Thumbnail URL", required: true },
      { key: "uploadDate", label: "Upload date (ISO)", placeholder: "2026-01-15T10:00:00Z", required: true },
      { key: "duration", label: "Duration (ISO 8601)", placeholder: "PT4M13S" },
      { key: "contentUrl", label: "Video file URL" },
      { key: "embedUrl", label: "Embed URL" },
    ],
  },
];

/** Look up a template by kind. */
export function templateFor(kind: JsonLdKind): JsonLdTemplate {
  return JSONLD_TEMPLATES.find((entry) => entry.kind === kind) ?? JSONLD_TEMPLATES[0];
}

/** The starting `key: value` block for a template. */
export function templateText(kind: JsonLdKind): string {
  return templateFor(kind)
    .fields.map((field) => `${field.key}: ${field.placeholder ?? ""}`.trimEnd())
    .join("\n");
}

/**
 * Parse the textarea into a key → value map.
 * Lines starting with `#` are treated as comments.
 */
function parseFields(input: string): Record<string, string> {
  const out: Record<string, string> = {};
  let currentKey: string | null = null;
  for (const rawLine of (input || "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf(":");
    const looksLikeKey = separator > 0 && /^[A-Za-z_][\w]*$/.test(line.slice(0, separator).trim());
    if (looksLikeKey) {
      const key = line.slice(0, separator).trim();
      out[key] = line.slice(separator + 1).trim();
      currentKey = key;
      continue;
    }
    // Continuation line: belongs to the previous key (multi-line FAQ / steps).
    if (currentKey) {
      out[currentKey] = `${out[currentKey]}\n${line}`.trim();
    }
  }
  return out;
}

/** Split a multi-line value into trimmed, non-empty lines. */
function lines(value: string | undefined): string[] {
  return (value || "")
    .split(/\r?\n|\\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Split "left | right" pairs used by FAQ / steps / breadcrumb fields. */
function pairs(value: string | undefined): { left: string; right: string }[] {
  return lines(value)
    .map((line) => {
      const index = line.indexOf("|");
      if (index < 0) return { left: line, right: "" };
      return { left: line.slice(0, index).trim(), right: line.slice(index + 1).trim() };
    })
    .filter((pair) => pair.left || pair.right);
}

function splitList(value: string | undefined): string[] {
  return (value || "")
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export interface JsonLdResult {
  json: string;
  missing: string[];
  kind: JsonLdKind;
}

/** Build the JSON-LD document for `kind` from the `key: value` block. */
export function buildJsonLd(kind: JsonLdKind, input: string): ToolOutcome<JsonLdResult> {
  const values = parseFields(input);
  const template = templateFor(kind);
  const missing = template.fields
    .filter((field) => field.required && !(values[field.key] ?? "").trim())
    .map((field) => field.label);

  if (Object.keys(values).length === 0) {
    return fail(
      "Nothing to build yet. Write at least one line in the form `key: value` — the template above lists the accepted keys."
    );
  }

  const doc: Record<string, unknown> = { "@context": "https://schema.org", "@type": kind };

  const set = (key: string, value: unknown) => {
    if (value === undefined || value === null || value === "") return;
    doc[key] = value;
  };

  switch (kind) {
    case "Article": {
      set("headline", values.headline);
      set("description", values.description);
      set("author", values.author ? { "@type": "Person", name: values.author } : undefined);
      set("publisher", values.publisher ? { "@type": "Organization", name: values.publisher } : undefined);
      set("image", values.image);
      set("datePublished", values.datePublished);
      set("dateModified", values.dateModified);
      set("mainEntityOfPage", values.url ? { "@type": "WebPage", "@id": values.url } : undefined);
      break;
    }
    case "Product": {
      set("name", values.name);
      set("description", values.description);
      set("image", values.image);
      set("sku", values.sku);
      set("brand", values.brand ? { "@type": "Brand", name: values.brand } : undefined);
      if (values.price && values.currency) {
        set("offers", {
          "@type": "Offer",
          price: values.price,
          priceCurrency: values.currency,
          availability: `https://schema.org/${values.availability || "InStock"}`,
          url: values.url || undefined,
        });
      }
      if (values.ratingValue && values.reviewCount) {
        set("aggregateRating", {
          "@type": "AggregateRating",
          ratingValue: values.ratingValue,
          reviewCount: values.reviewCount,
        });
      }
      break;
    }
    case "FAQPage": {
      const items = pairs(values.faq).filter((pair) => pair.left && pair.right);
      set("mainEntity", items.map((pair) => ({
        "@type": "Question",
        name: pair.left,
        acceptedAnswer: { "@type": "Answer", text: pair.right },
      })));
      break;
    }
    case "Organization":
    case "LocalBusiness": {
      set("name", values.name);
      set("url", values.url);
      set("logo", values.logo);
      set("telephone", values.telephone);
      if (values.address || values.locality || values.postalCode) {
        set("address", {
          "@type": "PostalAddress",
          streetAddress: values.address || undefined,
          addressLocality: values.locality || undefined,
          addressRegion: values.region || undefined,
          postalCode: values.postalCode || undefined,
          addressCountry: values.country || undefined,
        });
      }
      const profiles = splitList(values.sameAs);
      if (profiles.length) set("sameAs", profiles);
      break;
    }
    case "BreadcrumbList": {
      const trail = pairs(values.items);
      set("itemListElement", trail.map((pair, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: pair.left,
        item: pair.right || undefined,
      })));
      break;
    }
    case "Event": {
      set("name", values.name);
      set("startDate", values.startDate);
      set("endDate", values.endDate);
      set("description", values.description);
      set("url", values.url);
      if (values.location) {
        set("location", {
          "@type": "Place",
          name: values.location,
          address: values.address || undefined,
        });
      }
      if (values.price) {
        set("offers", {
          "@type": "Offer",
          price: values.price,
          priceCurrency: values.currency || "USD",
          url: values.url || undefined,
        });
      }
      break;
    }
    case "Recipe": {
      set("name", values.name);
      set("description", values.description);
      set("image", values.image);
      set("author", values.author ? { "@type": "Person", name: values.author } : undefined);
      set("prepTime", values.prepTime);
      set("cookTime", values.cookTime);
      set("recipeYield", values.recipeYield);
      const ingredients = splitList(values.recipeIngredient);
      if (ingredients.length) set("recipeIngredient", ingredients);
      const instructions = lines(values.recipeInstructions);
      if (instructions.length) {
        set("recipeInstructions", instructions.map((text) => ({
          "@type": "HowToStep",
          text,
        })));
      }
      break;
    }
    case "HowTo": {
      set("name", values.name);
      set("description", values.description);
      set("totalTime", values.totalTime);
      set("image", values.image);
      const steps = pairs(values.steps).filter((pair) => pair.left || pair.right);
      set("step", steps.map((pair, index) => ({
        "@type": "HowToStep",
        position: index + 1,
        name: pair.left || `Step ${index + 1}`,
        text: pair.right || pair.left,
      })));
      break;
    }
    case "Person": {
      set("name", values.name);
      set("jobTitle", values.jobTitle);
      set("url", values.url);
      set("image", values.image);
      const profiles = splitList(values.sameAs);
      if (profiles.length) set("sameAs", profiles);
      break;
    }
    case "VideoObject": {
      set("name", values.name);
      set("description", values.description);
      set("thumbnailUrl", values.thumbnailUrl);
      set("uploadDate", values.uploadDate);
      set("duration", values.duration);
      set("contentUrl", values.contentUrl);
      set("embedUrl", values.embedUrl);
      break;
    }
    default:
      break;
  }

  return ok({ json: JSON.stringify(doc, null, 2), missing, kind });
}

/** Wrap the JSON in the `<script>` tag that goes into the page head. */
export function wrapScriptTag(json: string): string {
  return `<script type="application/ld+json">\n${json}\n</script>`;
}
