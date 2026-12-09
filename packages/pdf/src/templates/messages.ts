import templateCatalog from "./template-catalog.json";

/**
 * Text a template prints itself, in English; `template-catalog.json` translates it (`pnpm pdf:translations`).
 * Declared for extraction in `apps/web/src/features/resume/template-text.ts`; keep both lists in step.
 */
const ENGLISH = {
	// Umbreon's default summary and projects headings, after its reference design.
	umbreonSummaryTitle: "Personal profile",
	umbreonProjectsTitle: "Project experience",
	// Umbreon's heading over the photo and contact details in its sidebar.
	umbreonPersonalDetails: "Personal details",
	// Umbreon's closing line on the first page when projects follow on pages of their own.
	umbreonProjectsFollow: "Projects on the following page",
};

export type TemplateMessages = typeof ENGLISH;

/** The English source strings, as the catalog generator looks them up. */
export const TEMPLATE_SOURCE_MESSAGES = Object.values(ENGLISH);

const catalogs: Record<string, Record<string, string>> = templateCatalog;

/** A template's own text in `locale`, falling back to English string by string. */
export function templateMessages(locale: string): TemplateMessages {
	const catalog = Object.hasOwn(catalogs, locale) ? catalogs[locale] : undefined;
	return Object.fromEntries(
		Object.entries(ENGLISH).map(([key, english]) => [key, catalog?.[english] || english]),
	) as TemplateMessages;
}
