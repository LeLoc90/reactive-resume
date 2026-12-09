import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { describe, expect, it } from "vite-plus/test";
import * as forme from "@formepdf/core";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { sampleResumeData } from "@reactive-resume/schema/resume/sample";
import { applyNewResumeTemplate } from "@reactive-resume/schema/resume/template-defaults";
import { renderResume } from "../../forme/render";

const makeResume = (locale = "en-US") => {
	const data = structuredClone(sampleResumeData);
	applyNewResumeTemplate(data, "umbreon");
	data.metadata.page.locale = locale;
	data.picture.hidden = true;
	data.sections.experience.items = data.sections.experience.items.slice(0, 1);
	data.sections.education.items = data.sections.education.items.slice(0, 1);
	data.sections.skills.items = data.sections.skills.items.slice(0, 3);
	for (const section of ["volunteer", "publications", "references", "interests", "awards", "certifications"] as const) {
		data.sections[section].hidden = true;
	}
	return data;
};

/** Each page's text, spaces dropped so wrapped runs still match. */
const renderPageTexts = async (data: ResumeData) => {
	const { pdf } = await renderResume(forme, { data, template: data.metadata.template });
	const task = getDocument({ data: pdf });
	try {
		const document = await task.promise;
		return await Promise.all(
			Array.from({ length: document.numPages }, async (_, index) => {
				const content = await (await document.getPage(index + 1)).getTextContent();
				return content.items.map((item) => ("str" in item ? item.str : "")).join("");
			}),
		);
	} finally {
		await task.destroy();
	}
};

const compact = (text: string) => text.replaceAll(" ", "");

describe("umbreon", () => {
	it("starts a new resume with the reference design's arrangement and look", () => {
		const data = makeResume();
		const [first] = data.metadata.layout.pages;

		expect(first?.main.slice(0, 2)).toEqual(["summary", "skills"]);
		expect(first?.sidebar).not.toContain("skills");
		expect(data.metadata.layout.sidebarWidth).toBe(35);
		expect(data.metadata.design.colors.primary).toBe("rgba(205, 20, 50, 1)");
		expect(data.metadata.typography.body).toMatchObject({ fontFamily: "Roboto", fontSize: 11 });
		expect(data.sections.skills.layout).toBe("inline");
	});

	it("prints the profile, skills and contact details first and the projects on a page of their own", async () => {
		const data = makeResume();
		const pages = (await renderPageTexts(data)).map(compact);
		const first = pages[0] ?? "";
		const resume = pages.slice(0, -1).join("");
		const second = pages.at(-1) ?? "";

		expect(first).toContain(compact(data.basics.name));
		expect(first).toContain(data.basics.email);
		expect(first).toContain(compact(data.sections.skills.items[0]?.name ?? ""));
		expect(resume).toContain(compact(data.sections.experience.items[0]?.company ?? ""));
		expect(first).toContain("Personalprofile");
		expect(first).not.toContain("Personaldetails");
		expect(resume).toContain("Projectsonthefollowingpage");
		expect(resume).not.toContain(compact(data.sections.projects.items[0]?.name ?? ""));
		// The page's banner replaces the section heading: the title prints once.
		expect(second.split("Projectexperience")).toHaveLength(2);
		expect(second).toContain(compact(data.sections.projects.items[0]?.name ?? ""));
		expect(second).not.toContain(compact(data.basics.name));
	});

	it("prints its own headings in German", async () => {
		const pages = (await renderPageTexts(makeResume("de-DE"))).map(compact);

		expect(pages[0]).toContain("PersönlichesProfil");
		expect(pages[0]).not.toContain("PersönlicheDaten");
		expect(pages.slice(0, -1).join("")).toContain("ProjekteaufFolgeseite");
		expect(pages.at(-1)).toContain("Projekterfahrung");
	});

	it("drops the projects page and the line pointing to it when no project is visible", async () => {
		const data = makeResume();
		for (const item of data.sections.projects.items) item.hidden = true;

		const withProjects = await renderPageTexts(makeResume());
		const pages = await renderPageTexts(data);
		const text = compact(pages.join(""));

		expect(withProjects.length).toBeGreaterThan(1);
		expect(pages).toHaveLength(withProjects.length - 1);
		expect(text).not.toContain("Projectsonthefollowingpage");
		expect(text).not.toContain("Projectexperience");
	});

	it("keeps a user's own section title", async () => {
		const data = makeResume();
		data.sections.projects.title = "Selected work";

		const second = compact((await renderPageTexts(data)).at(-1) ?? "");

		expect(second).toContain("Selectedwork");
		expect(second).not.toContain("Projectexperience");
	});

	it("opens a full-width page holding the projects with a banner for its first section", async () => {
		const data = makeResume();
		const [first] = data.metadata.layout.pages;
		if (!first) throw new Error("Umbreon starts with a page");
		first.main = first.main.filter((section) => section !== "experience");
		data.metadata.layout.pages = [first, { fullWidth: true, main: ["experience", "projects"], sidebar: [] }];
		data.sections.experience.title = "Project history";

		const pages = (await renderPageTexts(data)).map(compact);
		const last = pages.at(-1) ?? "";

		expect(pages.slice(0, -1).join("")).toContain("Projectsonthefollowingpage");
		// The banner carries the experience title, which isn't repeated as a heading; the projects keep theirs.
		expect(last.split("Projecthistory")).toHaveLength(2);
		expect(last).toContain(compact(data.sections.experience.items[0]?.company ?? ""));
		expect(last).toContain("Projectexperience");
		expect(last.indexOf("Projecthistory")).toBeLessThan(last.indexOf("Projectexperience"));
	});

	it("leaves a full-width page without projects as it is", async () => {
		const data = makeResume();
		const [first] = data.metadata.layout.pages;
		if (!first) throw new Error("Umbreon starts with a page");
		first.main = first.main.filter((section) => section !== "education");
		data.metadata.layout.pages = [first, { fullWidth: true, main: ["education"], sidebar: [] }];
		data.sections.projects.hidden = true;
		data.sections.education.title = "Studies";

		const pages = (await renderPageTexts(data)).map(compact);
		const text = pages.join("");

		expect(text).not.toContain("Projectsonthefollowingpage");
		expect(text).not.toContain("Projectexperience");
		expect(pages.at(-1)).toContain("Studies");
	});
});
