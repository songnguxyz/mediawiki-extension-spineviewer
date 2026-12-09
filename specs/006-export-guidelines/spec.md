# Feature Specification: Exports that meet the wiki's guidelines

**Feature Branch**: `006-export-guidelines`

**Created**: 2026-12-09

**Status**: Draft

**Input**: User description: "006: Xuất file theo quy tắc wiki. Save loop (GIF/APNG/WebP) và Save PNG của gadget 004/005 phải khớp "Spine Animation Export Guidelines" của cookierun.wiki: cắt sát nội dung pixel (không chừa nhiều khoảng trống), không nén mất dữ liệu/không artifact, tỉ lệ đúng như skel (scale gốc), mỗi file một hoạt ảnh, Multisample AA 8x (cả PNG), kích thước gần 100% nhất có thể trong giới hạn dung lượng file của wiki, 256 màu, color dither 50, alpha threshold 10, alpha dither 40 (threshold/dither chỉnh được cho hiệu ứng phát sáng), quality 10, 50 FPS (không phải 60), không quay màn hình. Hoạt ảnh hiệu ứng chạy song song (concurrent, ví dụ shadow_mix, blink) không cần xuất riêng. Quản trị viên (Song Ngư) sẽ đề xuất bỏ câu "tránh dùng chương trình bên thứ ba như Spine Viewer" khi gadget đạt chuẩn."

## Context

cookierun.wiki's "Spine Animation Export Guidelines" set the standard for animated (GIF) and PNG
exports of Spine files shown in galleries. They were written for the Spine editor's own export and
currently ask editors to avoid third-party viewers. The gadget's "Save PNG" and "Save loop" (specs
004/005) draw frames with the official Spine runtimes, so their output can meet the same standard.
A wiki administrator will propose dropping the "avoid third-party programs" sentence once exports
from the gadget meet every measurable point below.

Today the gadget exports at 12, 24 or 30 fps, sizes the image by texture density, crops to the
clip's skeleton bounds, cuts GIF transparency at 50% alpha without dithering, and uses the
browser's default anti-aliasing. Each of these differs from the guidelines.

"Guideline settings" below means: 256 colours, colour dither 50, alpha threshold 10, alpha dither
40, quality 10, 50 fps, multisample anti-aliasing 8x, 100% scale, cropped to the pixel contents.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An editor exports a gallery GIF with no setup (Priority: P1)

An editor opens a character's player, picks a clip and chooses "Save loop". The dialog opens on GIF
with the guideline settings already set. The editor saves, uploads the file and it meets the
gallery standard without changing anything.

**Why this priority**: GIFs are what galleries hold; the default path must produce an acceptable
file, or the guidelines' ban on third-party tools stays justified.

**Independent Test**: Export one clip of a 3.8 set and one of a 4.2 set with the default settings;
check each file against the Guideline check list (SC-001).

**Acceptance Scenarios**:

1. **Given** a loaded player, **When** the editor opens "Save loop", **Then** the format is GIF, the
   frame rate is 50 fps, the size is 100% and the colour and alpha settings show the guideline
   values.
2. **Given** the default settings, **When** the editor saves, **Then** the file holds only the
   chosen clip, plays at 50 fps (2/100 s per frame), uses at most 256 colours, and has no
   transparent margin wider than the padding of FR-004.
3. **Given** a clip with a soft glow, **When** the editor lowers the alpha threshold or alpha dither,
   **Then** the saved file uses the new values and the dialog says which values differ from the
   guidelines.

---

### User Story 2 - An editor saves a guideline PNG (Priority: P2)

An editor pauses on a pose and chooses "Save PNG". The image is drawn with 8x multisampling at 100%
scale and cropped to its pixels.

**Why this priority**: The guidelines' anti-aliasing rule covers PNGs too; PNGs are simpler, so
they follow the GIF work.

**Independent Test**: Save a PNG of a posed character; check the size against 100% scale, the
cropping, and the edge smoothness against an 8x reference.

**Acceptance Scenarios**:

1. **Given** a paused player, **When** the editor saves a PNG with default settings, **Then** the
   image is at 100% scale, cropped to its non-transparent pixels plus the FR-004 padding, and drawn
   with 8x multisampling.

---

### User Story 3 - An export too large for the wiki still fits (Priority: P2)

A long or large clip at 100% would exceed the wiki's upload limit. The editor sees this before
saving and gets the largest scale that fits.

**Why this priority**: The guidelines ask for "as close to 100% as possible while abiding by the
wiki's file size limits"; without help editors guess and retry.

**Independent Test**: Export a long clip whose 100% GIF exceeds the limit; the dialog offers a
smaller scale, and the saved file is under the limit.

**Acceptance Scenarios**:

1. **Given** a clip whose file at 100% would exceed the wiki's upload limit, **When** the export
   finishes, **Then** the dialog says the file is too large for the wiki and offers to export again
   at the largest scale (in steps of 5%) that it estimates will fit.
2. **Given** the editor accepts, **When** the new file is saved, **Then** it is under the limit and
   the dialog shows the scale used.

---

### User Story 4 - An administrator checks that exports meet the guidelines (Priority: P3)

Before proposing the rule change, the administrator wants proof that gadget exports meet the
guidelines.

**Why this priority**: Needed once, for the proposal; it does not change what readers see.

**Independent Test**: Read the export settings that the file and the dialog report, and compare
with the guidelines.

**Acceptance Scenarios**:

1. **Given** any export, **When** it finishes, **Then** the dialog lists the settings actually used
   (format, fps, scale, colours, dither, alpha threshold, alpha dither, anti-aliasing samples) so
   they can be quoted.
2. **Given** a browser that cannot multisample at 8x, **When** the editor exports, **Then** the
   dialog says how many samples were used and that the file does not meet the guidelines.

### Edge Cases

- The browser supports fewer than 8 multisample samples: use the most it supports, report the count
  (US4 scenario 2), never claim the file meets the guidelines.
- The clip draws nothing in some frames or at all: crop to the union of all frames' pixels; a clip
  with no pixels at all gives the existing "nothing to export" message.
- The player's speed is not 1×: the export keeps the player's speed as today (spec 004), and the
  dialog notes that the guidelines expect 1×.
- Zoom, pan, full screen and the stage size do not change the export (100% means the skeleton's own
  scale).
- A transparent background is required for galleries; with a solid background the alpha settings do
  not apply and the dialog disables them.
- Concurrent "effect" clips (such as `shadow_mix`, `blink`) are not exported alone and are not mixed
  into another clip's export; the export holds the chosen clip only.
- The wiki's upload limit cannot be read: use the configured default (Assumptions) and say so.
- APNG, WebP and WebM stay available as other formats; the guideline settings that apply to them
  (fps, scale, cropping, anti-aliasing) are their defaults too, and the dialog says that galleries
  expect GIF.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: "Save loop" MUST open on GIF with the guideline settings as defaults; "Save PNG" MUST
  open with the guideline settings that apply to a still image (100% scale, cropping, 8x
  multisampling).
- **FR-002**: The frame rate choices MUST include 50 fps, which is the default; GIF frames at 50 fps
  last exactly 2/100 s. Other rates stay available.
- **FR-003**: 100% scale MUST mean one skeleton unit per pixel at the skeleton's own scale as
  exported from the editor, independent of the player's zoom, pan and box size. Scale choices MUST
  be percentages (100% default, 5% steps down to 10%).
- **FR-004**: Exports MUST be cropped to the union of the non-transparent pixels of all frames
  (pixels whose alpha is at or above the alpha threshold, for GIF), plus a padding of 2 pixels on
  each side.
- **FR-005**: Frames MUST be drawn with 8x multisample anti-aliasing when the browser allows it,
  otherwise with the most it allows; the sample count used MUST be reported (FR-010).
- **FR-006**: GIF exports MUST use at most 256 colours with error-diffusion colour dithering at a
  strength from 0 to 100 (default 50), an alpha threshold from 0 to 255 below which pixels are
  transparent (default 10) and alpha dithering at a strength from 0 to 100 (default 40) between the
  threshold and full opacity; editors MUST be able to change these three values in the dialog.
- **FR-007**: The colour palette quality MUST be at least that of the Spine editor's export at
  quality 10: on the reference clips of SC-002 the average colour error MUST be no higher than the
  editor's.
- **FR-008**: Exports MUST be lossless apart from the GIF palette reduction of FR-006: no lossy
  re-encoding, no resampling unless the scale is below 100%.
- **FR-009**: The dialog MUST estimate the file size, read the wiki's upload limit, warn when the
  result exceeds it, and offer the largest 5% scale step it estimates will fit (US3).
- **FR-010**: After each export the dialog MUST list the settings used (format, fps, scale,
  colours, colour dither, alpha threshold, alpha dither, multisample count, speed) and say whether
  they match the guidelines; changed values MUST be marked.
- **FR-011**: Each export MUST contain exactly one clip, played once per loop, at the speed shown.
- **FR-012**: The dialog MUST link to the guidelines page and say that galleries expect GIF at the
  guideline settings.
- **FR-013**: Specs 004/005 behaviour stays: export code loads only when the dialog opens, nothing
  is uploaded, the builder's current combination and set are exported (005 FR-008).
- **FR-014**: New dialog texts MUST have English messages and a Vietnamese pack entry (004 i18n).

### Key Entities

- **Export settings**: format, fps, scale %, colour count, colour dither, alpha threshold, alpha
  dither, multisample samples (requested and used), background, speed. Compared with the guideline
  values for the report of FR-010.
- **Guideline values**: the fixed reference set from the wiki's guidelines (Context).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With default settings, 10 of 10 test exports (5 clips × 3.8 and 4.2 sets, including
  one with glow) meet every measurable guideline point: 50 fps, ≤ 256 colours, 100% scale or the
  largest fitting step, transparent margins ≤ 2 px, one clip per file, 8x samples on a browser that
  allows it.
- **SC-002**: On three reference clips exported both by the Spine editor (guideline settings) and
  by the gadget, at the same scale and frame: the image size differs by at most 4 px per side and
  a reviewer cannot tell them apart in a side-by-side check at 100% zoom.
- **SC-003**: For a clip whose 100% file exceeds the upload limit, the editor gets a file under the
  limit in at most one extra export.
- **SC-004**: An export of a 3-second clip at 100% finishes in under 60 seconds on a mid-range
  laptop.
- **SC-005**: The settings report of FR-010 matches the file's real frame delays, colour count and
  pixel size in 10 of 10 exports.

## Assumptions

- The guidelines' numbers follow the Spine editor's GIF export: alpha threshold on a 0–255 scale,
  colour and alpha dither as 0–100 strengths, "quality 10" as the editor's palette quality setting;
  the gadget meets it by palette accuracy (FR-007) rather than copying the editor's algorithm.
- "Properly scaled in the .skel file's initial import" and "100% export size" both mean the
  skeleton's own scale (FR-003), as the Spine editor exports by default.
- The wiki's upload limit is read from the wiki; if it cannot be read, 10 MB is assumed and shown.
- "Uncompressed" means no lossy compression; GIF's lossless LZW coding is allowed.
- Readers and editors use desktop browsers for gallery exports; phones may export but may not reach
  8x samples.
- The policy change on the wiki (dropping "avoid third-party programs") is the administrator's
  task, outside this feature; this feature only provides compliant output and the settings report.
- Concurrent effect clips cannot be layered into an export by this feature (the guidelines allow
  exports without them, with a note on the wiki page).
