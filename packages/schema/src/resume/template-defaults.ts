import type { Template } from "../templates";
import type { ResumeData } from "./data";

/** Apply a template's initial layout and styling while creating a resume. */
export function applyNewResumeTemplate(data: ResumeData, template: Template) {
	const { metadata } = data;
	metadata.template = template;
	if (template !== "umbreon") return;

	metadata.layout.pages = [
		{
			fullWidth: false,
			main: ["summary", "experience", "education", "volunteer", "publications", "references"],
			sidebar: ["skills", "languages", "profiles", "certifications", "awards", "interests"],
		},
		{ fullWidth: true, main: ["projects"], sidebar: [] },
	];
	metadata.layout.sidebarWidth = 33;
	metadata.page.hideSectionIcons = false;
	metadata.design.colors.primary = "rgba(169, 21, 45, 1)";
	metadata.design.level.type = "hidden";
	metadata.typography.heading.fontFamily = "Arimo";
	metadata.typography.heading.fontWeights = ["700"];
	metadata.typography.body.fontFamily = "Arimo";
	metadata.typography.body.fontWeights = ["400", "700"];
	data.picture.borderRadius = data.picture.size / 2;
	data.summary.icon = "user-circle";
	data.sections.skills.icon = "code-block";
	data.sections.projects.icon = "folder-simple";
}
