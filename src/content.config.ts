import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const httpUrlSchema = z
  .string()
  .url()
  .refine((val) => /^https?:\/\//i.test(val), 'Only http(s) URLs are allowed');

/**
 * Blog Collection
 * Posts in MDX with full SEO frontmatter for GEO/AEO optimization.
 */
const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string().max(160, 'SEO descriptions should be 160 characters or less'),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      heroImage: image().optional(),
      author: z.string().default('david-rueda'),
      tags: z.array(z.string()).default([]),
      draft: z.boolean().default(false),
      // SEO/GEO specific fields
      canonicalUrl: httpUrlSchema.optional(),
      noindex: z.boolean().default(false),
      ogType: z.enum(['article', 'website']).default('article'),
    }),
});

/**
 * Case Studies Collection
 * B2B success stories with structured data for rich results.
 */
const caseStudies = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/case-studies' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string().max(160),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      heroImage: image().optional(),
      client: z.string(),
      industry: z.string(),
      results: z
        .array(
          z.object({
            metric: z.string(),
            value: z.string(),
            description: z.string().optional(),
          })
        )
        .optional(),
      testimonial: z
        .object({
          quote: z.string(),
          author: z.string(),
          role: z.string(),
          avatar: image().optional(),
        })
        .optional(),
      tags: z.array(z.string()).default([]),
      draft: z.boolean().default(false),
    }),
});

/**
 * Authors Collection
 * Author profiles for E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness).
 */
const authors = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/authors' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      role: z.string(),
      bio: z.string(),
      avatar: image().optional(),
      credentials: z.array(z.string()).default([]),
      social: z
        .object({
          twitter: httpUrlSchema.optional(),
          linkedin: httpUrlSchema.optional(),
          github: httpUrlSchema.optional(),
          website: httpUrlSchema.optional(),
        })
        .optional(),
    }),
});

export const collections = { blog, 'case-studies': caseStudies, authors };
