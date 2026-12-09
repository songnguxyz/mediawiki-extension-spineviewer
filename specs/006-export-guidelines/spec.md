# Feature Specification: Standard-quality exports

**Feature Branch**: `006-export-guidelines`

**Created**: 2026-12-09

**Status**: Draft

**Input**: User description: "006: Xuất file theo quy tắc wiki. Save loop (GIF/APNG/WebP) và Save PNG của gadget 004/005 phải khớp "Spine Animation Export Guidelines" của cookierun.wiki: cắt sát nội dung pixel (không chừa nhiều khoảng trống), không nén mất dữ liệu/không artifact, tỉ lệ đúng như skel (scale gốc), mỗi file một hoạt ảnh, Multisample AA 8x (cả PNG), kích thước gần 100% nhất có thể trong giới hạn dung lượng file của wiki, 256 màu, color dither 50, alpha threshold 10, alpha dither 40 (threshold/dither chỉnh được cho hiệu ứng phát sáng), quality 10, 50 FPS (không phải 60), không quay màn hình. Hoạt ảnh hiệu ứng chạy song song (concurrent, ví dụ shadow_mix, blink) không cần xuất riêng." Revised 2026-12-09: "Wiki mong muốn không phải tải lên hoạt ảnh đã render như trước nữa, nên bỏ quy tắc kích thước. Không cần xuất cho gallery nữa, nhưng người dùng thì vẫn cần phải có animation theo quy chuẩn cho việc sáng tạo nội dung - vậy nên đừng nhắc gì về quy tắc, vẫn cho phép user tùy biến sau này nếu có nhu cầu."

## Context

Readers use "Save PNG" and "Save loop" (specs 004/005) to make content: edits, fan pages, videos,
posts. The wiki no longer needs rendered animations uploaded to galleries, but the quality bar the
community used for them remains the expected standard for exported animations. Today the gadget
exports at 12, 24 or 30 fps, sizes the image by texture density, crops to the clip's skeleton
bounds, cuts GIF transparency at 50% alpha without dithering and uses the browser's default
anti-aliasing, which falls short of that standard.

"Standard settings" below means: transparent background, 256 colours, colour dither 50, alpha threshold 10, alpha dither
40, 50 fps, multisample anti-aliasing 8x, 100% scale, cropped to the pixel contents. They are the
defaults; readers may change them, and the dialog remembers their changes. The dialog presents them as ordinary defaults and does not refer
to any wiki rule or gallery.

## Clarifications

### Session 2026-12-09

- Q: Must exports fit the wiki's upload size limit? → A: No. Rendered animations are no longer
  uploaded to galleries, so there is no size rule and no size warning.
- Q: Should the dialog mention the wiki's export guidelines or galleries? → A: No. The standard
  settings are just the defaults; readers can change them.
- Q: Should the dialog remember a reader's changed settings next time? → A: Yes, in the reader's own
  browser, for every page; "Reset to defaults" restores the standard settings and forgets the saved ones.
- Q: Which format does "Save loop" open on? → A: GIF; APNG, WebP and WebM stay in the list.
- Q: What background do exports use by default? → A: Transparent, whatever background the player
  shows; readers can pick a solid colour in the dialog.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A reader exports a clean GIF with no setup (Priority: P1)

A reader opens a character's player, picks a clip and chooses "Save loop". The dialog opens on GIF
with the standard settings. The reader saves and gets a smooth, tightly cropped, full-size GIF of
that one clip, ready to use in their content.

**Why this priority**: GIF is the format most content uses; the default path must give a clean
result with no tuning.

**Independent Test**: Export one clip of a 3.8 set and one of a 4.2 set with the default settings;
check frame timing, colour count, scale, cropping and edge smoothness (SC-001).

**Acceptance Scenarios**:

1. **Given** a loaded player, **When** the reader opens "Save loop", **Then** the format is GIF, the
   frame rate is 50 fps, the scale is 100% and the colour and alpha settings show the standard
   values.
2. **Given** the default settings, **When** the reader saves, **Then** the file holds only the chosen
   clip, plays at 50 fps (2/100 s per frame), uses at most 256 colours, and has no transparent
   margin wider than the padding of FR-004.

---

### User Story 2 - A reader tunes the export (Priority: P2)

A clip has a soft glow that looks hard-edged with the defaults, or the reader wants a smaller,
slower or differently dithered file. They change the settings in the dialog and save.

**Why this priority**: Defaults cover most clips; glow effects and special uses need adjustment.

**Independent Test**: Change each setting once and check that the saved file follows it.

**Acceptance Scenarios**:

1. **Given** a clip with a glow, **When** the reader lowers the alpha threshold or changes alpha
   dither, **Then** the saved file uses the new values.
2. **Given** the dialog, **When** the reader changes fps, scale, colour dither or anti-aliasing,
   **Then** the saved file follows each change.
3. **Given** changed settings, **When** the reader opens the dialog again on any page, **Then** it
   opens with their changed settings.
4. **Given** changed settings, **When** the reader chooses "Reset to defaults", **Then** every
   setting returns to the standard value and the saved settings are forgotten.

---

### User Story 3 - A reader saves a clean PNG (Priority: P2)

A reader pauses on a pose and chooses "Save PNG". The image is drawn with 8x multisampling at 100%
scale and cropped to its pixels.

**Why this priority**: Stills are common in content; they share the drawing improvements of US1.

**Independent Test**: Save a PNG of a posed character; check the size against 100% scale, the
cropping and the edge smoothness.

**Acceptance Scenarios**:

1. **Given** a paused player, **When** the reader saves a PNG with default settings, **Then** the
   image is at 100% scale, cropped to its non-transparent pixels plus the FR-004 padding, and drawn
   with 8x multisampling.

### Edge Cases

- The browser supports fewer than 8 multisample samples: use the most it supports, without an
  error.
- The clip draws nothing in some frames: crop to the union of all frames' pixels; a clip with no
  pixels at all gives the existing "nothing to export" message.
- The player's speed is not 1×: the export keeps the player's speed, as today (spec 004).
- Zoom, pan, full screen and the stage size do not change the export (100% means the skeleton's own
  scale).
- The player shows a solid background: the export is still transparent by default. If the reader
  picks a solid background in the dialog, the alpha settings do not apply and the dialog disables them.
- Concurrent "effect" clips (such as `shadow_mix`, `blink`) are not mixed into another clip's
  export; the export holds the chosen clip only.
- A very large or long export at 100% may produce a big file or take long; the existing time and
  memory limits of spec 004 still apply, and the reader can lower the scale or fps.
- The browser blocks storage (private mode, blocked site data): the dialog opens with the standard
  settings and works normally.
- APNG, WebP and WebM stay available; the standard settings that apply to them (fps, scale,
  cropping, anti-aliasing) are their defaults too. WebM has no transparency, so it stays unavailable
  until the reader picks a solid background (as in spec 004); the dialog says why.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: "Save loop" MUST open on GIF with the standard settings as defaults (or the reader's saved
  settings, FR-009); "Save PNG" MUST
  open with the standard settings that apply to a still image (transparent background, 100% scale,
  cropping, 8x multisampling). The default background is transparent regardless of the player's
  background.
- **FR-002**: The frame rate choices MUST include 50 fps, which is the default; GIF frames at 50 fps
  last exactly 2/100 s. Other rates stay available.
- **FR-003**: 100% scale MUST mean one skeleton unit per pixel at the skeleton's own scale,
  independent of the player's zoom, pan and box size. Scale choices MUST be percentages (100%
  default, 5% steps down to 10%, and up to 200%).
- **FR-004**: Exports MUST be cropped to the union of the non-transparent pixels of all frames
  (for GIF, pixels whose alpha is at or above the alpha threshold), plus a padding of 2 pixels on
  each side. Readers MAY turn cropping off to keep the clip's full bounds.
- **FR-005**: Frames MUST be drawn with 8x multisample anti-aliasing by default when the browser
  allows it, otherwise with the most it allows; readers MAY choose fewer samples. Where the browser
  has no multisampled targets (WebGL 1), any choice other than Off gives 4 samples by supersampling.
- **FR-006**: GIF exports MUST use at most 256 colours with error-diffusion colour dithering at a
  strength from 0 to 100 (default 50), an alpha threshold from 0 to 255 below which pixels are
  transparent (default 10) and alpha dithering at a strength from 0 to 100 (default 40) between the
  threshold and full opacity; readers MUST be able to change these three values.
- **FR-007**: The GIF colour palette MUST keep colour error low: on the reference clips of SC-002,
  with colour dither set to 0 (nearest palette colour), the average colour error MUST be no higher
  than the current exporter's. Dithering adds per-pixel error by design and is judged by eye (SC-002).
- **FR-008**: Exports MUST be lossless apart from the GIF palette reduction of FR-006: no lossy
  re-encoding, no resampling at 100% scale.
- **FR-009**: The dialog MUST remember the reader's settings in their own browser and open with them
  next time, on any page; it MUST offer "Reset to defaults", returning every setting to the standard
  value and forgetting the saved settings. If the browser cannot store them, the dialog opens with
  the standard settings.
- **FR-010**: The dialog MUST NOT mention wiki rules, guidelines or galleries.
- **FR-011**: Each export MUST contain exactly one clip, played once per loop, at the speed shown.
- **FR-012**: Specs 004/005 behaviour stays: export code loads only when the dialog opens, nothing
  is uploaded, the builder's current combination and set are exported (005 FR-008).
- **FR-013**: New dialog texts MUST have English messages and a Vietnamese pack entry (004 i18n).

### Key Entities

- **Export settings**: format, fps, scale %, cropping on/off, colour count, colour dither, alpha
  threshold, alpha dither, multisample samples, background, speed.
- **Standard settings**: the fixed default values listed in Context, used for the defaults and for
  "Reset to defaults".
- **Saved settings**: the reader's last export settings, kept in their own browser for all pages.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With default settings, 10 of 10 test exports (5 clips × 3.8 and 4.2 sets, including
  one with glow) meet every standard value: 50 fps, ≤ 256 colours, 100% scale, transparent margins
  ≤ 2 px, one clip per file, 8x samples on a browser that allows it.
- **SC-002**: On three reference clips, a reviewer comparing the new and the current export
  side by side at 100% zoom prefers the new one for edge smoothness and soft edges in 3 of 3 cases.
- **SC-003**: Every setting change of US2 shows in the saved file in 10 of 10 checks.
- **SC-004**: An export of a 3-second clip at 100% finishes in under 60 seconds on a mid-range
  laptop (a 4-core CPU with integrated graphics, Chrome stable); the machine used is recorded with
  the result.

## Assumptions

- Alpha threshold uses a 0–255 scale; colour and alpha dither are 0–100 strengths, as in the Spine
  editor's GIF export that the community standard comes from.
- The community's "quality 10" is a palette-quality setting of the Spine editor; the gadget meets
  the intent through palette accuracy (FR-007) and does not offer a separate "quality" setting.
- 100% means the skeleton's own scale, as the Spine editor exports by default.
- "Uncompressed" means no lossy compression; GIF's lossless LZW coding is allowed.
- Phones may export but may not reach 8x samples.
- Concurrent effect clips cannot be layered into an export by this feature.
