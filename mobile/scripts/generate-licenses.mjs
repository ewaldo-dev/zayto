import { Buffer } from "node:buffer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mobileRoot = path.resolve(__dirname, "..");
const fontsDir = path.join(mobileRoot, "assets", "fonts");
const nodeModulesDir = path.join(mobileRoot, "node_modules");
const outputFile = path.join(mobileRoot, "src", "features", "settings", "model", "licensesData.ts");
const pkgJsonPath = path.join(mobileRoot, "package.json");

const PRINT_WIDTH = 100;
const CHECK_MODE = process.argv.includes("--check");

const SIL_OFL_1_1_PARAGRAPHS = [
  "SIL OPEN FONT LICENSE Version 1.1 (26 February 2007)",
  "PREAMBLE: The goals of the Open Font License (OFL) are to stimulate worldwide development of collaborative font projects, to support the font creation efforts of academic and linguistic communities, and to provide a free and open framework in which fonts may be shared and improved in partnership with others.",
  "The OFL allows the licensed fonts to be used, studied, modified and redistributed freely as long as they are not sold by themselves. The fonts, including any derivative works, can be bundled, embedded, redistributed and/or sold with any software provided that any reserved names are not used by derivative works. The fonts and derivatives, however, cannot be released under any other type of license. The requirement for fonts to remain under this license does not apply to any document created using the fonts or their derivatives.",
  'DEFINITIONS: "Font Software" refers to the set of files released by the Copyright Holder(s) under this license and clearly marked as such. This may include source files, build scripts and documentation. "Reserved Font Name" refers to any names specified as such after the copyright statement(s). "Original Version" refers to the collection of Font Software components as distributed by the Copyright Holder(s). "Modified Version" refers to any derivative made by adding to, deleting, or substituting, in part or in whole, any of the components of the Original Version, by changing formats or by porting the Font Software to a new environment. "Author" refers to any designer, engineer, programmer, technical writer or other person who contributed to the Font Software.',
  "PERMISSION & CONDITIONS: Permission is hereby granted, free of charge, to any person obtaining a copy of the Font Software, to use, study, copy, merge, embed, modify, redistribute, and sell modified and unmodified copies of the Font Software, subject to the following conditions:",
  "1) Neither the Font Software nor any of its individual components, in Original or Modified Versions, may be sold by itself.",
  "2) Original or Modified Versions of the Font Software may be bundled, redistributed and/or sold with any software, provided that each copy contains the above copyright notice and this license. These can be included either as stand-alone text files, human-readable headers or in the appropriate machine-readable metadata fields within text or binary files as long as those fields can be easily viewed by the user.",
  "3) No Modified Version of the Font Software may use the Reserved Font Name(s) unless explicit written permission is granted by the corresponding Copyright Holder. This restriction only applies to the primary font name as presented to the users.",
  "4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font Software shall not be used to promote, endorse or advertise any Modified Version, except to acknowledge the contribution(s) of the Copyright Holder(s) and the Author(s) or with their explicit written permission.",
  "5) The Font Software, modified or unmodified, in part or in whole, must be distributed entirely under this license, and must not be distributed under any other license. The requirement for fonts to remain under this license does not apply to any document created using the Font Software.",
  "TERMINATION: This license becomes null and void if any of the above conditions are not met.",
  'DISCLAIMER: THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
];

const APACHE_2_0_PARAGRAPHS = [
  "Apache License, Version 2.0, January 2004 (https://www.apache.org/licenses/)",
  '1. Definitions. "License" shall mean the terms and conditions for use, reproduction, and distribution as defined by Sections 1 through 9 of this document. "Licensor" shall mean the copyright owner or entity authorized by the copyright owner that is granting the License. "Legal Entity" shall mean the union of the acting entity and all other entities that control, are controlled by, or are under common control with that entity. "You" (or "Your") shall mean an individual or Legal Entity exercising permissions granted by this License. "Source" form shall mean the preferred form for making modifications, including but not limited to software source code, documentation source, and configuration files. "Object" form shall mean any form resulting from mechanical transformation or translation of a Source form. "Work" shall mean the work of authorship made available under the License. "Derivative Works" shall mean any work that is based on (or derived from) the Work. "Contribution" shall mean any work of authorship intentionally submitted to the Licensor for inclusion in the Work. "Contributor" shall mean Licensor and any individual or Legal Entity on behalf of whom a Contribution has been received by Licensor.',
  "2. Grant of Copyright License. Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare Derivative Works of, publicly display, publicly perform, sublicense, and distribute the Work and such Derivative Works in Source or Object form.",
  "3. Grant of Patent License. Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable (except as stated in this section) patent license to make, have made, use, offer to sell, sell, import, and otherwise transfer the Work, where such license applies only to those patent claims licensable by such Contributor that are necessarily infringed by their Contribution(s) alone or by combination of their Contribution(s) with the Work. If You institute patent litigation against any entity alleging that the Work or a Contribution constitutes direct or contributory patent infringement, then any patent licenses granted to You under this License for that Work shall terminate as of the date such litigation is filed.",
  "4. Redistribution. You may reproduce and distribute copies of the Work or Derivative Works thereof in any medium, with or without modifications, and in Source or Object form, provided that: (a) You give any other recipients of the Work or Derivative Works a copy of this License; (b) You cause any modified files to carry prominent notices stating that You changed the files; (c) You retain, in the Source form of any Derivative Works that You distribute, all copyright, patent, trademark, and attribution notices from the Source form of the Work; and (d) if the Work includes a NOTICE text file as part of its distribution, You include a readable copy of the attribution notices contained within such NOTICE file.",
  "5. Submission of Contributions. Unless You explicitly state otherwise, any Contribution intentionally submitted for inclusion in the Work by You to the Licensor shall be under the terms and conditions of this License, without any additional terms or conditions.",
  "6. Trademarks. This License does not grant permission to use the trade names, trademarks, service marks, or product names of the Licensor, except as required for reasonable and customary use in describing the origin of the Work and reproducing the content of the NOTICE file.",
  '7. Disclaimer of Warranty. Unless required by applicable law or agreed to in writing, Licensor provides the Work on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING, without limitation, any warranties or conditions of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A PARTICULAR PURPOSE.',
  "8. Limitation of Liability. In no event and under no legal theory, whether in tort (including negligence), contract, or otherwise, unless required by applicable law or agreed to in writing, shall any Contributor be liable to You for damages, including any direct, indirect, special, incidental, or consequential damages of any kind arising as a result of this License or out of the use or inability to use the Work.",
  "9. Accepting Warranty or Additional Liability. While redistributing the Work or Derivative Works thereof, You may choose to offer, and charge a fee for, acceptance of support, warranty, indemnity, or other liability obligations consistent with this License, solely on Your own behalf and on Your sole responsibility.",
];

const MIT_PARAGRAPHS = [
  "MIT License",
  'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
  "The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.",
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
];

const ISC_PARAGRAPHS = [
  "ISC License",
  "Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.",
  'THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.',
];

function sanitizeText(input) {
  return input
    .replace(/\u2014/g, "-")
    .replace(/\u00b7/g, ",")
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatStringLiteral(value) {
  if (value.includes('"') && !value.includes("'")) {
    return `'${value.replace(/\\/g, "\\\\")}'`;
  }
  return JSON.stringify(value);
}

function formatConstStringArray(name, values) {
  const lines = [`const ${name}: readonly string[] = [`];
  for (const val of values) {
    lines.push(`  ${formatStringLiteral(val)},`);
  }
  lines.push("];");
  return lines.join("\n");
}

function formatPackageEntry(name, copyrightExpr, indent) {
  const isIdentifier = /^[A-Z_][A-Z0-9_]*$/.test(copyrightExpr);
  const valueStr = isIdentifier ? copyrightExpr : formatStringLiteral(copyrightExpr);
  const singleLine = `${indent}{ name: ${formatStringLiteral(name)}, copyright: ${valueStr} },`;
  if (singleLine.length <= PRINT_WIDTH) {
    return singleLine;
  }
  const propSingle = `${indent}  copyright: ${valueStr},`;
  if (propSingle.length <= PRINT_WIDTH) {
    return [
      `${indent}{`,
      `${indent}  name: ${formatStringLiteral(name)},`,
      propSingle,
      `${indent}},`,
    ].join("\n");
  }
  return [
    `${indent}{`,
    `${indent}  name: ${formatStringLiteral(name)},`,
    `${indent}  copyright:`,
    `${indent}    ${valueStr},`,
    `${indent}},`,
  ].join("\n");
}

function formatPropertyString(indent, key, value) {
  const single = `${indent}${key}: ${formatStringLiteral(value)},`;
  if (single.length <= PRINT_WIDTH) {
    return single;
  }
  return `${indent}${key}:\n${indent}  ${formatStringLiteral(value)},`;
}

function readTtfMetadata(filePath) {
  const buf = fs.readFileSync(filePath);
  const numTables = buf.readUInt16BE(4);
  let nameOff = 0;
  for (let i = 0; i < numTables; i++) {
    const tag = buf.toString("ascii", 12 + i * 16, 16 + i * 16);
    if (tag === "name") {
      nameOff = buf.readUInt32BE(20 + i * 16);
      break;
    }
  }
  if (nameOff === 0) {
    throw new Error(`Font file is missing an OpenType 'name' table: ${filePath}`);
  }

  const count = buf.readUInt16BE(nameOff + 2);
  const strOff = nameOff + buf.readUInt16BE(nameOff + 4);
  let copyright = "";
  let family = "";

  for (let i = 0; i < count; i++) {
    const rec = nameOff + 6 + i * 12;
    const platformId = buf.readUInt16BE(rec);
    const nameId = buf.readUInt16BE(rec + 6);
    const length = buf.readUInt16BE(rec + 8);
    const offset = buf.readUInt16BE(rec + 10);

    const decode = () => {
      const slice = buf.subarray(strOff + offset, strOff + offset + length);
      if (platformId === 3) {
        return Buffer.from(slice).swap16().toString("utf16le");
      }
      return slice.toString("latin1");
    };

    if (nameId === 0 && (platformId === 3 || (!copyright && platformId === 1))) {
      copyright = sanitizeText(decode());
    }
    if (nameId === 1 && (platformId === 3 || (!family && platformId === 1))) {
      family = sanitizeText(decode());
    }
  }

  return { copyright, family };
}

function collectFontLicenses() {
  const fontFiles = fs
    .readdirSync(fontsDir)
    .filter((file) => file.toLowerCase().endsWith(".ttf"))
    .sort((a, b) => a.localeCompare(b));

  const groupedByCopyright = new Map();

  for (const file of fontFiles) {
    const { copyright, family } = readTtfMetadata(path.join(fontsDir, file));
    if (!/^noto\b/i.test(file.replace(/([a-z])([A-Z])/g, "$1 $2")) && !/^noto\b/i.test(family)) {
      throw new Error(
        `Non-Noto font detected ("${file}", family "${family}"). Add explicit font license handling to scripts/generate-licenses.mjs.`
      );
    }
    if (!copyright) {
      throw new Error(`Missing copyright record (nameID 0) in font file: ${file}`);
    }
    const baseLabel = file.startsWith("NotoSansSyriacWestern-")
      ? "Noto Sans Syriac Western (Regular, Bold)"
      : "Noto Sans (Regular, Bold)";
    const key = `${baseLabel}::${copyright}`;
    if (!groupedByCopyright.has(key)) {
      groupedByCopyright.set(key, {
        label: baseLabel,
        copyright: copyright.endsWith(".") ? copyright : `${copyright}.`,
        files: [],
      });
    }
    groupedByCopyright.get(key).files.push(file);
  }

  const entries = [...groupedByCopyright.values()].sort((a, b) => a.label.localeCompare(b.label));
  return [
    {
      id: "google-noto-fonts",
      title: "Google Noto Fonts",
      licenseLabel: "SIL OFL 1.1",
      sourceFiles: fontFiles,
      copyrightLines: entries.map((entry) => `${entry.label}: ${entry.copyright}`),
      licenseParagraphsName: "SIL_OFL_1_1_PARAGRAPHS",
    },
  ];
}

function findMatchingFiles(dir, prefix) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((entry) => entry.toUpperCase().startsWith(prefix))
    .sort((a, b) => a.localeCompare(b));
}

function extractCopyrightLines(text) {
  const lines = text.split(/\r?\n/);
  const matches = [];
  for (const raw of lines) {
    const line = sanitizeText(raw);
    if (/^copyright\b/i.test(line)) {
      matches.push(line);
    }
  }
  return [...new Set(matches)];
}

function formatAuthorFallback(author) {
  if (!author) return "";
  if (typeof author === "string") {
    return sanitizeText(author);
  }
  if (typeof author === "object" && typeof author.name === "string") {
    return sanitizeText(author.name);
  }
  return "";
}

function parseLucideDualLicense(licenseText) {
  const parts = licenseText.split(/\r?\n---\r?\n/);
  if (parts.length < 2) {
    throw new Error("Unexpected lucide-react-native LICENSE format.");
  }
  const iscCopyright = extractCopyrightLines(parts[0])[0];
  const mitCopyright = extractCopyrightLines(parts[1])[0];
  const iconListMatch = parts[1].match(
    /derived from the Feather project:\s*([\s\S]*?)\s*The MIT License/i
  );
  if (!iscCopyright || !mitCopyright || !iconListMatch) {
    throw new Error("Could not extract Feather dual-license details from lucide-react-native.");
  }
  const featherIcons = sanitizeText(iconListMatch[1]).replace(/\s*,\s*/g, ", ");
  return {
    copyright: `${iscCopyright} (ISC); ${mitCopyright} (MIT, Feather-iconen).`,
    paragraphs: [
      "ISC License",
      iscCopyright,
      ISC_PARAGRAPHS[1],
      ISC_PARAGRAPHS[2],
      "The MIT License (MIT) (for icons derived from the Feather project)",
      mitCopyright,
      MIT_PARAGRAPHS[1],
      MIT_PARAGRAPHS[2],
      MIT_PARAGRAPHS[3],
      `Feather-derived icons used in lucide-react-native include: ${featherIcons}.`,
    ],
  };
}

function collectRuntimeLicenses() {
  const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
  const depNames = Object.keys(pkgJson.dependencies ?? {}).sort((a, b) => a.localeCompare(b));

  const apachePackages = [];
  const iscFeatherPackages = [];
  const mitPackages = [];
  const iscPackages = [];
  const noticesByGroup = {
    "apache-2-0": [],
    "isc-feather-mit": [],
    isc: [],
    mit: [],
  };
  let lucideParagraphs = null;

  for (const name of depNames) {
    const depDir = path.join(nodeModulesDir, ...name.split("/"));
    const depPkgPath = path.join(depDir, "package.json");
    if (!fs.existsSync(depPkgPath)) {
      throw new Error(`Missing installed dependency metadata for "${name}" at ${depPkgPath}`);
    }
    const depPkg = JSON.parse(fs.readFileSync(depPkgPath, "utf8"));
    const licenseId = sanitizeText(String(depPkg.license ?? ""));
    const licenseFiles = findMatchingFiles(depDir, "LICENSE");
    const noticeFiles = findMatchingFiles(depDir, "NOTICE");

    const licenseText =
      licenseFiles.length > 0 ? fs.readFileSync(path.join(depDir, licenseFiles[0]), "utf8") : "";

    let groupId = "mit";
    let copyright = "";

    if (name === "lucide-react-native" && licenseText.includes("Feather project")) {
      const parsed = parseLucideDualLicense(licenseText);
      groupId = "isc-feather-mit";
      copyright = parsed.copyright;
      lucideParagraphs = parsed.paragraphs;
      iscFeatherPackages.push({ name, copyright });
    } else if (/^apache-2\.0$/i.test(licenseId)) {
      groupId = "apache-2-0";
      const fromLicense = extractCopyrightLines(licenseText);
      const authorFallback = formatAuthorFallback(depPkg.author);
      copyright =
        fromLicense.length > 0
          ? fromLicense.join("; ")
          : authorFallback
            ? `Copyright ${authorFallback}`
            : `Copyright ${name} contributors`;
      apachePackages.push({ name, copyright });
    } else if (/^isc$/i.test(licenseId)) {
      groupId = "isc";
      const fromLicense = extractCopyrightLines(licenseText);
      const authorFallback = formatAuthorFallback(depPkg.author);
      copyright =
        fromLicense.length > 0
          ? fromLicense.join("; ")
          : authorFallback
            ? `Copyright ${authorFallback}`
            : `Copyright ${name} contributors`;
      iscPackages.push({ name, copyright });
    } else if (/^mit$/i.test(licenseId)) {
      groupId = "mit";
      const fromLicense = extractCopyrightLines(licenseText);
      const authorFallback = formatAuthorFallback(depPkg.author);
      copyright =
        fromLicense.length > 0
          ? fromLicense.join("; ")
          : authorFallback
            ? `Copyright ${authorFallback}`
            : `Copyright ${name} contributors`;
      mitPackages.push({ name, copyright });
    } else {
      throw new Error(
        `Unsupported license "${licenseId || "unknown"}" for runtime dependency "${name}". Add handling to scripts/generate-licenses.mjs.`
      );
    }

    for (const noticeFile of noticeFiles) {
      const noticeText = sanitizeText(fs.readFileSync(path.join(depDir, noticeFile), "utf8"));
      if (noticeText) {
        noticesByGroup[groupId].push(`${name}: ${noticeText}`);
      }
    }
  }

  const groups = [];
  if (apachePackages.length > 0) {
    groups.push({
      id: "apache-2-0",
      title: "Apache-2.0 pakketten",
      licenseLabel: "Apache-2.0",
      summary:
        noticesByGroup["apache-2-0"].length > 0
          ? noticesByGroup["apache-2-0"].join(" ")
          : "Geen apart NOTICE-bestand meegeleverd door het onderstaande pakket.",
      packages: apachePackages,
      licenseParagraphsName: "APACHE_2_0_PARAGRAPHS",
    });
  }
  if (iscFeatherPackages.length > 0 && lucideParagraphs) {
    groups.push({
      id: "isc-feather-mit",
      title: "ISC en MIT (iconen)",
      licenseLabel: "ISC + MIT",
      summary: "lucide-react-native gebruikt ISC voor Lucide-iconen en MIT voor Feather-iconen.",
      packages: iscFeatherPackages,
      licenseParagraphsName: "LUCIDE_DUAL_PARAGRAPHS",
    });
  }
  if (iscPackages.length > 0) {
    groups.push({
      id: "isc",
      title: "ISC pakketten",
      licenseLabel: "ISC",
      summary:
        "Alle onderstaande runtime-pakketten vallen onder de ISC-licentie met de vermelde copyrightregel.",
      packages: iscPackages,
      licenseParagraphsName: "ISC_PARAGRAPHS",
    });
  }
  if (mitPackages.length > 0) {
    groups.push({
      id: "mit",
      title: "MIT pakketten",
      licenseLabel: "MIT",
      summary:
        "Alle onderstaande runtime-pakketten vallen onder de MIT-licentie met de vermelde copyrightregel.",
      packages: mitPackages,
      licenseParagraphsName: "MIT_PARAGRAPHS",
    });
  }

  return { groups, lucideParagraphs };
}

function generateLicensesData() {
  const fontLicenses = collectFontLicenses();
  const { groups, lucideParagraphs } = collectRuntimeLicenses();

  const copyrightCounts = new Map();
  for (const group of groups) {
    if (group.id !== "mit") continue;
    for (const pkg of group.packages) {
      copyrightCounts.set(pkg.copyright, (copyrightCounts.get(pkg.copyright) ?? 0) + 1);
    }
  }

  const sharedConsts = [];
  const copyrightExprMap = new Map();
  const expoCopyright = "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)";
  const metaCopyright = "Copyright (c) Meta Platforms, Inc. and affiliates.";

  if ((copyrightCounts.get(expoCopyright) ?? 0) >= 2) {
    sharedConsts.push(`const EXPO_COPYRIGHT = ${formatStringLiteral(expoCopyright)};`);
    copyrightExprMap.set(expoCopyright, "EXPO_COPYRIGHT");
  }
  if ((copyrightCounts.get(metaCopyright) ?? 0) >= 2) {
    sharedConsts.push(`const META_COPYRIGHT = ${formatStringLiteral(metaCopyright)};`);
    copyrightExprMap.set(metaCopyright, "META_COPYRIGHT");
  }

  const lines = [
    'import type { LicensePackageItem } from "../components/LicenseAccordionCard";',
    "",
    "export interface FontLicenseNotice {",
    "  id: string;",
    "  title: string;",
    "  licenseLabel: string;",
    "  sourceFiles: readonly string[];",
    "  copyrightLines: readonly string[];",
    "  licenseParagraphs: readonly string[];",
    "}",
    "",
    "export interface RuntimeLicenseGroup {",
    "  id: string;",
    "  title: string;",
    "  licenseLabel: string;",
    "  summary: string;",
    "  packages: readonly LicensePackageItem[];",
    "  licenseParagraphs: readonly string[];",
    "}",
    "",
    formatConstStringArray("SIL_OFL_1_1_PARAGRAPHS", SIL_OFL_1_1_PARAGRAPHS),
    "",
    formatConstStringArray("APACHE_2_0_PARAGRAPHS", APACHE_2_0_PARAGRAPHS),
    "",
  ];

  if (lucideParagraphs) {
    lines.push(formatConstStringArray("LUCIDE_DUAL_PARAGRAPHS", lucideParagraphs));
    lines.push("");
  }
  if (groups.some((g) => g.licenseParagraphsName === "ISC_PARAGRAPHS")) {
    lines.push(formatConstStringArray("ISC_PARAGRAPHS", ISC_PARAGRAPHS));
    lines.push("");
  }

  lines.push(formatConstStringArray("MIT_PARAGRAPHS", MIT_PARAGRAPHS));
  lines.push("");

  if (sharedConsts.length > 0) {
    lines.push(...sharedConsts);
    lines.push("");
  }

  lines.push("export const FONT_LICENSES: readonly FontLicenseNotice[] = [");
  for (const font of fontLicenses) {
    lines.push("  {");
    lines.push(`    id: ${formatStringLiteral(font.id)},`);
    lines.push(`    title: ${formatStringLiteral(font.title)},`);
    lines.push(`    licenseLabel: ${formatStringLiteral(font.licenseLabel)},`);
    lines.push("    sourceFiles: [");
    for (const file of font.sourceFiles) {
      lines.push(`      ${formatStringLiteral(file)},`);
    }
    lines.push("    ],");
    lines.push("    copyrightLines: [");
    for (const cp of font.copyrightLines) {
      lines.push(`      ${formatStringLiteral(cp)},`);
    }
    lines.push("    ],");
    lines.push(`    licenseParagraphs: ${font.licenseParagraphsName},`);
    lines.push("  },");
  }
  lines.push("];");
  lines.push("");

  lines.push("export const RUNTIME_LICENSE_GROUPS: readonly RuntimeLicenseGroup[] = [");
  for (const group of groups) {
    lines.push("  {");
    lines.push(`    id: ${formatStringLiteral(group.id)},`);
    lines.push(`    title: ${formatStringLiteral(group.title)},`);
    lines.push(`    licenseLabel: ${formatStringLiteral(group.licenseLabel)},`);
    lines.push(formatPropertyString("    ", "summary", group.summary));
    if (group.packages.length === 1) {
      const pkg = group.packages[0];
      const expr = copyrightExprMap.get(pkg.copyright) ?? pkg.copyright;
      const isIdentifier = /^[A-Z_][A-Z0-9_]*$/.test(expr);
      const valStr = isIdentifier ? expr : formatStringLiteral(expr);
      const singleLine = `    packages: [{ name: ${formatStringLiteral(pkg.name)}, copyright: ${valStr} }],`;
      if (singleLine.length <= PRINT_WIDTH) {
        lines.push(singleLine);
      } else {
        lines.push("    packages: [");
        lines.push(formatPackageEntry(pkg.name, expr, "      "));
        lines.push("    ],");
      }
    } else {
      lines.push("    packages: [");
      for (const pkg of group.packages) {
        const expr = copyrightExprMap.get(pkg.copyright) ?? pkg.copyright;
        lines.push(formatPackageEntry(pkg.name, expr, "      "));
      }
      lines.push("    ],");
    }
    lines.push(`    licenseParagraphs: ${group.licenseParagraphsName},`);
    lines.push("  },");
  }
  lines.push("];");
  lines.push("");

  return lines.join("\n");
}

const generated = generateLicensesData();

if (CHECK_MODE) {
  if (!fs.existsSync(outputFile)) {
    console.error("licensesData.ts is missing. Run: npm run licenses:gen");
    process.exit(1);
  }
  const current = fs.readFileSync(outputFile, "utf8");
  if (current !== generated) {
    console.error(
      "licensesData.ts is out of date with package.json, node_modules, or assets/fonts. Run: npm run licenses:gen"
    );
    process.exit(1);
  }
  console.log("Licenses check passed (licensesData.ts is up to date).");
} else {
  fs.writeFileSync(outputFile, generated, "utf8");
  console.log(`Generated ${path.relative(mobileRoot, outputFile).replace(/\\/g, "/")}.`);
}
