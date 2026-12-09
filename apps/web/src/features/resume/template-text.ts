// oxlint-disable no-unused-expressions -- these descriptors exist only for Lingui to extract.
import { msg } from "@lingui/core/macro";

// The text PDF templates print themselves (`packages/pdf/src/templates/messages.ts`). It's declared here so Lingui
// extracts it into the app's catalogs for translators; `pnpm pdf:translations` copies the translations to the PDF.
// Keep both lists in step: the generator fails when one of these is missing from the catalog.
msg`Personal profile`;
msg`Project experience`;
msg`Personal details`;
msg`Projects on the following page`;
