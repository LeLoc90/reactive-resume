import { describe, expect, it } from "vite-plus/test";
import * as forme from "@formepdf/core";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { sampleResumeData } from "@reactive-resume/schema/resume/sample";
import { applyNewResumeTemplate } from "@reactive-resume/schema/resume/template-defaults";
import { PhosphorIcon } from "../../forme/icons";
import { renderResume } from "../../forme/render";
import { renderResumeWebPage } from "../../html/web-page";
import { espeonContactIcons } from "./contact-icons";

function makeResume() {
	const data = structuredClone(sampleResumeData);
	applyNewResumeTemplate(data, "espeon");
	data.sections.experience.items = data.sections.experience.items.slice(0, 1);
	data.sections.education.items = data.sections.education.items.slice(0, 1);
	data.sections.skills.items = data.sections.skills.items.slice(0, 2);
	data.sections.projects.items = data.sections.projects.items.slice(0, 1);
	for (const section of [
		"volunteer",
		"publications",
		"references",
		"interests",
		"awards",
		"certifications",
		"profiles",
	] as const) {
		data.sections[section].hidden = true;
	}
	return data;
}

describe("Espeon", () => {
	it("prints the uppercase letterhead, experience, and projects together on page one", async () => {
		const data = makeResume();
		const { pdf } = await renderResume(forme, { data, template: data.metadata.template });
		const task = getDocument({ data: pdf });
		try {
			const document = await task.promise;
			expect(document.numPages).toBe(1);
			const content = await (await document.getPage(1)).getTextContent();
			const first = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");

			expect(first).toContain(data.basics.name.toUpperCase());
			expect(first).toContain(data.sections.experience.items[0]?.company);
			expect(first).toContain(data.sections.projects.items[0]?.name);
			expect(first).toMatch(/SKILLS.*LANGUAGES.*PROJECTS/u);
			const xPosition = (text: string) => {
				const item = content.items.find((entry) => "str" in entry && entry.str.startsWith(text));
				if (!item || !("str" in item)) throw Error(`Missing PDF text: ${text}`);
				return item.transform[4];
			};
			expect(xPosition("March 2022") - xPosition("EXPERIENCE")).toBeCloseTo(3, 0);
			const detailsX = xPosition("Senior Game Developer");
			expect(xPosition("Computer Science")).toBeCloseTo(detailsX, 0);
			expect(xPosition("C#, Editor Tools")).toBeCloseTo(detailsX, 0);
			expect(xPosition("C++, Blueprints")).toBeCloseTo(detailsX, 0);
			expect(xPosition("Echoes of the Void")).toBeCloseTo(detailsX, 0);
		} finally {
			await task.destroy();
		}
	});

	it("draws the corner marks on the letterhead page only", async () => {
		type LaidOutPage = Awaited<ReturnType<typeof renderResume>>["layout"]["pages"][number];
		const cornerMarks = (page: LaidOutPage) =>
			page.elements.flatMap(function marks(element): unknown[] {
				const own = element.kind === "Svg" && Math.round(element.width) === 184 ? [element] : [];
				return [...own, ...element.children.flatMap(marks)];
			}).length;

		// A page the content flows onto shares the letterhead page's style, so only an absent mark keeps its heading clear.
		const overflowing = structuredClone(sampleResumeData);
		applyNewResumeTemplate(overflowing, "espeon");
		const flowed = await renderResume(forme, { data: overflowing, template: overflowing.metadata.template });
		expect(overflowing.metadata.layout.pages).toHaveLength(1);
		const [letterhead, continuation] = flowed.layout.pages;
		if (!letterhead || !continuation) throw Error("Expected the content to flow onto a second page");
		expect(cornerMarks(letterhead)).toBe(1);
		expect(cornerMarks(continuation)).toBe(0);

		// A later layout page starts at the same height as a continuation page.
		const split = makeResume();
		const first = split.metadata.layout.pages[0];
		if (!first) throw Error("Missing first page");
		first.main = first.main.filter((section) => section !== "projects");
		split.metadata.layout.pages.push({ fullWidth: true, main: ["projects"], sidebar: [] });
		const [, later] = (await renderResume(forme, { data: split, template: split.metadata.template })).layout.pages;
		if (!later) throw Error("Expected two pages");
		expect(cornerMarks(later)).toBe(0);
		expect(later.contentY).toBeCloseTo(continuation.contentY, 1);
	});

	it("keeps an empty Projects section available in the layout editor", async () => {
		const data = makeResume();
		data.sections.projects.items = [];
		const { layout } = await renderResume(forme, { data, template: data.metadata.template });

		expect(layout.pages).toHaveLength(1);
		expect(data.metadata.layout.pages[0]?.main).toContain("projects");
	});

	it("sets projects apart: a one-line period, a larger name on the date's baseline and a wider gap", async () => {
		const data = makeResume();
		const project = data.sections.projects.items[0];
		if (!project) throw Error("Missing sample project");
		data.sections.projects.items = ["Alpha", "Bravo"].map((name) => ({
			...project,
			id: `project-${name}`,
			name,
			period: "12.2025 – 11.2026",
			description: `<p>${name} detail.</p><ul><li><p>${name} point.</p></li></ul>`,
		}));
		const first = data.metadata.layout.pages[0];
		if (!first) throw Error("Missing first page");
		first.main = ["projects", ...first.main.filter((section) => section !== "projects")];
		const { pdf } = await renderResume(forme, { data, template: data.metadata.template });
		const task = getDocument({ data: pdf });
		try {
			const content = await (await (await task.promise).getPage(1)).getTextContent();
			const item = (text: string) => {
				const found = content.items.find((entry) => "str" in entry && entry.str === text);
				if (!found || !("str" in found)) throw Error(`Missing PDF text: ${text}`);
				return found;
			};
			const { fontSize } = data.metadata.typography.body;

			expect(item("12.2025 – 11.2026").str).toBe("12.2025 – 11.2026");
			expect(item("Alpha").transform[0]).toBeCloseTo(fontSize + 1, 1);
			expect(item("Alpha").transform[5]).toBeCloseTo(item("12.2025 – 11.2026").transform[5], 1);
			// A bullet starts at the same edge as a plain paragraph.
			const bullet = content.items.find((entry) => "str" in entry && entry.str.trim() === "•");
			if (!bullet || !("str" in bullet)) throw Error("Missing list bullet");
			expect(Math.abs(bullet.transform[4] - item("Alpha detail.").transform[4])).toBeLessThan(1.5);
			// The name sits on the line above its detail; the next project starts further below the detail than that.
			const y = (text: string) => item(text).transform[5];
			const withinProject = y("Alpha") - y("Alpha detail.");
			expect(y("Alpha point.") - y("Bravo") - withinProject).toBeGreaterThan(data.metadata.page.gapY * 2);
		} finally {
			await task.destroy();
		}
	});

	it("moves a project to the next page when it cannot fit in the remaining space", async () => {
		const data = makeResume();
		const project = data.sections.projects.items[0];
		if (!project) throw Error("Missing sample project");
		data.sections.projects.items = Array.from({ length: 8 }, (_, index) => ({
			...project,
			id: `project-${index}`,
			name: `Project ${index}`,
			description: `<p>Beginning ${index}. ${"Project details cover planning, implementation, and testing. ".repeat(7)}End ${index}.</p>`,
		}));
		const { pdf } = await renderResume(forme, { data, template: data.metadata.template });
		const task = getDocument({ data: pdf });
		try {
			const document = await task.promise;
			expect(document.numPages).toBeGreaterThan(1);
			const pages = await Promise.all(
				Array.from({ length: document.numPages }, async (_, index) => {
					const content = await (await document.getPage(index + 1)).getTextContent();
					return content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
				}),
			);
			expect(pages.findIndex((text) => text.includes("PROJECTS"))).toBe(
				pages.findIndex((text) => text.includes("Project 0")),
			);
			for (let index = 0; index < 8; index++) {
				const page = pages.find((text) => text.includes(`Project ${index}`));
				expect(page).toContain(`Beginning ${index}`);
				expect(page).toContain(`End ${index}`);
			}
		} finally {
			await task.destroy();
		}
	});

	it("keeps the full description when a single project exceeds a page", async () => {
		const data = makeResume();
		const project = data.sections.projects.items[0];
		if (!project) throw Error("Missing sample project");
		project.description = `<p>Project beginning. ${"Project details cover planning, implementation, and testing. ".repeat(220)}Project ending.</p>`;
		const { pdf } = await renderResume(forme, { data, template: data.metadata.template });
		const task = getDocument({ data: pdf });
		try {
			const document = await task.promise;
			const pages = await Promise.all(
				Array.from({ length: document.numPages }, async (_, index) => {
					const content = await (await document.getPage(index + 1)).getTextContent();
					return content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
				}),
			);
			expect(pages.join(" ")).toContain("Project beginning.");
			expect(pages.join(" ")).toContain("Project ending.");
			expect(pages.join(" ").match(/\bplanning\b/g)).toHaveLength(220);
		} finally {
			await task.destroy();
		}
	});

	it("places four languages per row and wraps additional languages", async () => {
		const data = makeResume();
		const first = data.sections.languages.items[0];
		if (!first) throw Error("Missing sample language");
		data.sections.languages.items = ["Alpha", "Bravo", "Charlie", "Delta", "Echo"].map((language) => ({
			...first,
			id: language,
			language,
		}));
		const { pdf } = await renderResume(forme, { data, template: data.metadata.template });
		const task = getDocument({ data: pdf });
		try {
			const document = await task.promise;
			const content = await (await document.getPage(1)).getTextContent();
			const position = (text: string) => {
				const item = content.items.find((entry) => "str" in entry && entry.str === text);
				if (!item || !("str" in item)) throw Error(`Missing PDF text: ${text}`);
				return item.transform;
			};
			expect(position("Delta")[5]).toBeCloseTo(position("Alpha")[5], 0);
			expect(position("Echo")[5]).toBeLessThan(position("Alpha")[5]);
			expect(position("Echo")[4]).toBeCloseTo(position("Alpha")[4], 0);
		} finally {
			await task.destroy();
		}
	});

	it("keeps contact and projects in the single public web page", async () => {
		const data = makeResume();
		data.basics.customFields.push({
			id: "sample-linkedin",
			icon: "linkedin-logo",
			text: "LinkedIn",
			link: "https://linkedin.com/in/example",
		});
		const { html } = await renderResumeWebPage({ data });

		expect(html).toContain("mailto:");
		expect(html).toContain(data.sections.projects.items[0]?.name);
		expect(html).toContain('data-region="header"');
		expect(html).toContain('stroke="#D2D2D2" stroke-width="2"');
		for (const [name, color] of [
			["envelope", "#9a173f"],
			["device-mobile", "#9a173f"],
			["linkedin-logo", "#9a173f"],
			["game-controller", "#9a173f"],
			["diamond", "#666666"],
		] as const) {
			const icon = PhosphorIcon({
				name,
				color,
				weight: "fill",
				paths: espeonContactIcons,
				...(name !== "diamond" ? { opacity: 0.8544 } : {}),
			});
			expect(icon?.props.content).toBeTruthy();
			expect(html).toContain(icon?.props.content.replaceAll("/>", "></path>"));
		}
		const location = PhosphorIcon({
			name: "map-pin",
			color: "#9a173f",
			badge: true,
			opacity: 0.8544,
			paths: espeonContactIcons,
		});
		expect(html).toContain(location?.props.content.replaceAll("/>", "></path>"));
	});
});
