import type { LicensePackageItem } from "../components/LicenseAccordionCard";

export interface FontLicenseNotice {
  id: string;
  title: string;
  licenseLabel: string;
  sourceFiles: readonly string[];
  copyrightLines: readonly string[];
  licenseParagraphs: readonly string[];
}

export interface RuntimeLicenseGroup {
  id: string;
  title: string;
  licenseLabel: string;
  summary: string;
  packages: readonly LicensePackageItem[];
  licenseParagraphs: readonly string[];
}

const SIL_OFL_1_1_PARAGRAPHS: readonly string[] = [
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

const APACHE_2_0_PARAGRAPHS: readonly string[] = [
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

const LUCIDE_DUAL_PARAGRAPHS: readonly string[] = [
  "ISC License",
  "Copyright (c) 2026 Lucide Icons and Contributors",
  "Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.",
  'THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.',
  "The MIT License (MIT) (for icons derived from the Feather project)",
  "Copyright (c) 2013-present Cole Bemis",
  'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
  "The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.",
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
  "Feather-derived icons used in lucide-react-native include: airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out.",
];

const MIT_PARAGRAPHS: readonly string[] = [
  "MIT License",
  'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
  "The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.",
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
];

const EXPO_COPYRIGHT = "Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)";
const META_COPYRIGHT = "Copyright (c) Meta Platforms, Inc. and affiliates.";

export const FONT_LICENSES: readonly FontLicenseNotice[] = [
  {
    id: "google-noto-fonts",
    title: "Google Noto Fonts",
    licenseLabel: "SIL OFL 1.1",
    sourceFiles: ["NotoSans-Bold.ttf", "NotoSans-Regular.ttf", "NotoSansSyriacWestern-Regular.ttf"],
    copyrightLines: [
      "Noto Sans (Regular, Bold): Copyright 2015-2021 Google LLC. All Rights Reserved.",
      "Noto Sans Syriac Western (Regular, Bold): Copyright 2022 The Noto Project Authors (https://github.com/notofonts/syriac).",
    ],
    licenseParagraphs: SIL_OFL_1_1_PARAGRAPHS,
  },
];

export const RUNTIME_LICENSE_GROUPS: readonly RuntimeLicenseGroup[] = [
  {
    id: "apache-2-0",
    title: "Apache-2.0 pakketten",
    licenseLabel: "Apache-2.0",
    summary: "Geen apart NOTICE-bestand meegeleverd door het onderstaande pakket.",
    packages: [{ name: "drizzle-orm", copyright: "Copyright Drizzle Team" }],
    licenseParagraphs: APACHE_2_0_PARAGRAPHS,
  },
  {
    id: "isc-feather-mit",
    title: "ISC en MIT (iconen)",
    licenseLabel: "ISC + MIT",
    summary: "lucide-react-native gebruikt ISC voor Lucide-iconen en MIT voor Feather-iconen.",
    packages: [
      {
        name: "lucide-react-native",
        copyright:
          "Copyright (c) 2026 Lucide Icons and Contributors (ISC); Copyright (c) 2013-present Cole Bemis (MIT, Feather-iconen).",
      },
    ],
    licenseParagraphs: LUCIDE_DUAL_PARAGRAPHS,
  },
  {
    id: "mit",
    title: "MIT pakketten",
    licenseLabel: "MIT",
    summary:
      "Alle onderstaande runtime-pakketten vallen onder de MIT-licentie met de vermelde copyrightregel.",
    packages: [
      { name: "@expo/metro-runtime", copyright: EXPO_COPYRIGHT },
      {
        name: "@react-native-community/netinfo",
        copyright: "Copyright (c) 2015-present, Facebook, Inc.",
      },
      { name: "@sentry/react-native", copyright: "Copyright (c) 2017-2024 Sentry" },
      { name: "expo", copyright: EXPO_COPYRIGHT },
      { name: "expo-asset", copyright: EXPO_COPYRIGHT },
      { name: "expo-audio", copyright: EXPO_COPYRIGHT },
      { name: "expo-blur", copyright: EXPO_COPYRIGHT },
      { name: "expo-constants", copyright: EXPO_COPYRIGHT },
      { name: "expo-file-system", copyright: EXPO_COPYRIGHT },
      { name: "expo-font", copyright: EXPO_COPYRIGHT },
      { name: "expo-haptics", copyright: EXPO_COPYRIGHT },
      { name: "expo-linking", copyright: EXPO_COPYRIGHT },
      { name: "expo-notifications", copyright: EXPO_COPYRIGHT },
      { name: "expo-router", copyright: "Copyright 650 Industries, Inc." },
      { name: "expo-screen-capture", copyright: EXPO_COPYRIGHT },
      { name: "expo-sensors", copyright: EXPO_COPYRIGHT },
      { name: "expo-sqlite", copyright: EXPO_COPYRIGHT },
      { name: "expo-status-bar", copyright: EXPO_COPYRIGHT },
      { name: "expo-store-review", copyright: EXPO_COPYRIGHT },
      { name: "expo-web-browser", copyright: EXPO_COPYRIGHT },
      { name: "react", copyright: META_COPYRIGHT },
      { name: "react-dom", copyright: META_COPYRIGHT },
      { name: "react-native", copyright: META_COPYRIGHT },
      {
        name: "react-native-gesture-handler",
        copyright: "Copyright (c) 2016 Software Mansion <swmansion.com>",
      },
      { name: "react-native-keyboard-controller", copyright: "Copyright (c) 2021 Kiryl Ziusko" },
      {
        name: "react-native-reanimated",
        copyright: "Copyright (c) 2016 Software Mansion <swmansion.com>",
      },
      { name: "react-native-safe-area-context", copyright: "Copyright (c) 2019 Th3rd Wave" },
      {
        name: "react-native-screens",
        copyright: "Copyright (c) 2018 Software Mansion <swmansion.com>",
      },
      { name: "react-native-svg", copyright: "Copyright (c) [2015-2016] [Horcrux]" },
      { name: "react-native-view-shot", copyright: "Copyright (c) 2016 Gaëtan Renaudeau" },
      {
        name: "react-native-web",
        copyright:
          "Copyright (c) Nicolas Gallagher.; Copyright (c) Meta Platforms, Inc. and affiliates.",
      },
      { name: "react-native-worklets", copyright: "Copyright (c) 2024 nobody" },
      {
        name: "sql.js",
        copyright:
          "Copyright (c) 2017 sql.js authors (see AUTHORS); Copyright 2017 Ryusei Yamaguchi; COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER",
      },
      { name: "zustand", copyright: "Copyright (c) 2019 Paul Henschel" },
    ],
    licenseParagraphs: MIT_PARAGRAPHS,
  },
];
