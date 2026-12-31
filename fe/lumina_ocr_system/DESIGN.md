---
name: Lumina OCR System
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#434656'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#737688'
  outline-variant: '#c3c5d9'
  surface-tint: '#004ced'
  primary: '#003ec7'
  on-primary: '#ffffff'
  primary-container: '#0052ff'
  on-primary-container: '#dfe3ff'
  inverse-primary: '#b7c4ff'
  secondary: '#565e74'
  on-secondary: '#ffffff'
  secondary-container: '#dae2fd'
  on-secondary-container: '#5c647a'
  tertiary: '#005474'
  on-tertiary: '#ffffff'
  tertiary-container: '#006e95'
  on-tertiary-container: '#caeaff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dde1ff'
  primary-fixed-dim: '#b7c4ff'
  on-primary-fixed: '#001452'
  on-primary-fixed-variant: '#0038b6'
  secondary-fixed: '#dae2fd'
  secondary-fixed-dim: '#bec6e0'
  on-secondary-fixed: '#131b2e'
  on-secondary-fixed-variant: '#3f465c'
  tertiary-fixed: '#c4e7ff'
  tertiary-fixed-dim: '#7bd0ff'
  on-tertiary-fixed: '#001e2c'
  on-tertiary-fixed-variant: '#004c69'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  code-sm:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 20px
  sidebar-width: 260px
  max-content-width: 1440px
---

## Brand & Style

The design system is engineered for high-performance optical character recognition (OCR) workflows where clarity, precision, and efficiency are paramount. The brand personality is **Professional, Technical, and Reliable**, aimed at enterprise users and developers who require a tool that feels like a high-precision instrument rather than a social toy.

The visual style follows a **Modern Corporate** aesthetic with a lean towards **Minimalism**. It prioritizes a high ratio of "signal-to-noise," using generous whitespace to separate scanned data from interface controls. The interface utilizes a structured grid, subtle depth, and a focused color palette to ensure that the user's primary focus remains on the extracted text and document accuracy.

## Colors

The palette is anchored by **Tech Blue (#0052FF)**, a vibrant, high-contrast primary color that signals action and intelligence. This is supported by a deep Slate secondary color for high-level navigation components like sidebars.

- **Primary:** Used for primary actions, progress indicators, and active states.
- **Secondary:** Reserved for the sidebar background and primary navigation text to provide strong structural grounding.
- **Neutral:** A range of Slate and Gray scales are used for secondary text, borders, and UI backgrounds to maintain a clean, institutional feel.
- **Success/Error:** Use standard semantic greens and reds, but desaturated to match the professional tone of the system.

## Typography

The typography system uses **Inter** for all UI elements to ensure maximum legibility and a neutral, modern character. For the OCR output and technical data (like confidence scores or JSON exports), **JetBrains Mono** is introduced to provide a clear distinction between the "Interface" and the "Data."

Hierarchies are strictly enforced through weight and scale. Headlines use semi-bold weights with tighter letter-spacing to appear authoritative, while body text maintains a generous line height to prevent user fatigue during long document reviews.

## Layout & Spacing

The layout utilizes a **Fixed-Fluid Hybrid Grid**. The sidebar is fixed at 260px to maintain consistent navigation, while the main content area expands to a maximum width of 1440px. 

- **Sidebar:** A slim, vertical navigation bar on the left.
- **Main Workspace:** A two-pane layout for OCR tasks—the left pane displays the source image/PDF, and the right pane displays the editable text results.
- **Rhythm:** A 4px baseline grid ensures consistent vertical alignment. Margins for cards and primary containers are set to 24px (lg) to create an airy, premium feel.

## Elevation & Depth

This design system employs **Tonal Layers** combined with **Ambient Shadows**. Instead of heavy shadows, depth is communicated through subtle shifts in background color and thin, low-contrast borders.

- **Level 0 (Background):** #F8FAFC (Light Gray) for the main application background.
- **Level 1 (Cards/Panels):** #FFFFFF (White) with a 1px border (#E2E8F0) and a very soft blur (Y: 2px, B: 4px, Opacity: 0.05).
- **Level 2 (Modals/Popovers):** White with a more pronounced elevation (Y: 10px, B: 20px, Opacity: 0.1) to focus user attention.

Interactive elements like buttons use a subtle scale-down effect (98%) on click rather than deep shadows to maintain a "tactile but flat" aesthetic.

## Shapes

The shape language is defined as **Rounded (Level 2)**. This specific radius (8px for standard components) balances the professional "seriousness" of sharp corners with the modern "friendliness" of fully rounded shapes.

- **Standard Buttons/Inputs:** 8px (0.5rem)
- **Large Cards/Panels:** 16px (1rem)
- **Status Tags/Chips:** Pill-shaped (Full radius) to distinguish them from interactive buttons.

## Components

### Buttons
- **Primary:** Solid Tech Blue with white text. High contrast, 8px corner radius.
- **Secondary:** Outline variant with a 1px border of Tech Blue.
- **Ghost:** No background or border, Tech Blue text. Used for less frequent sidebar actions.

### Sidebar
- **Background:** Slate #0F172A.
- **Icons:** 20px Stroke-based icons (2px weight) in a muted silver, turning white on active state.
- **Indicator:** A 3px vertical Tech Blue bar on the left edge of the active menu item.

### OCR Result Cards
- Use a white background with a thin #E2E8F0 border.
- Grouping: Use horizontal dividers to separate different "blocks" of detected text.
- Metadata: Use `code-sm` (JetBrains Mono) for confidence percentages (e.g., "98% Match").

### Input Fields
- Subtle gray background (#F1F5F9) that turns white with a Tech Blue border on focus. 
- Placeholder text in a light gray to ensure the UI feels "clean" until data is entered.

### Status Badges
- Small, pill-shaped indicators for status: "Processing" (Blue), "Verified" (Green), "Error" (Red). Use low-saturation background colors with high-saturation text for readability.