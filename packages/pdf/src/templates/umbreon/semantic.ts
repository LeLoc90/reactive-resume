import { baseManifest, itemHeaderRowPart } from "../../semantic/shared-parts";

export const umbreonSemanticManifest = baseManifest("umbreon", [
	itemHeaderRowPart,
	{
		name: "header-details",
		key: "header-details",
		owner: { kind: "header", key: "header" },
		binding: { type: "primitive", primitive: "View", source: "existing" },
		route: { parent: "owner", at: "end", take: [{ kind: "picture" }, { kind: "contact-list" }] },
	},
]);
