---
name: Owa, Lagos in 3D
description: A survey map of Lagos you scroll along, following one parcel from Yaba to Victoria Island.
colors:
  survey-paper: "#eef0e8"
  card-paper: "#f8f9f4"
  map-ink: "#13201f"
  ink-soft: "#33403e"
  muted-ink: "#555f5c"
  hairline-rule: "#c9ccbf"
  lagoon-teal: "#1e5f69"
  danfo-yellow: "#f5b700"
  route-orange: "#b83a17"
  route-orange-deep: "#96300f"
  night-paper: "#0f1a1e"
  night-card: "#15232a"
  night-ink: "#e8ece4"
  night-route: "#f2774a"
  night-lagoon: "#7cc4cf"
typography:
  display:
    fontFamily: "Familjen Grotesk Variable, Arial Narrow, sans-serif"
    fontSize: "clamp(46px, 5.2vw, 78px)"
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "-0.032em"
  headline:
    fontFamily: "Familjen Grotesk Variable, Arial Narrow, sans-serif"
    fontSize: "clamp(34px, 3.4vw, 46px)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Familjen Grotesk Variable, Arial Narrow, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Atkinson Hyperlegible Next Variable, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.55
  lede:
    fontFamily: "Atkinson Hyperlegible Next Variable, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Atkinson Hyperlegible Next Variable, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.2
  code:
    fontFamily: "Atkinson Hyperlegible Mono Variable, ui-monospace, monospace"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.2
rounded:
  tag: "6px"
  control: "10px"
  card: "14px"
  pill: "999px"
spacing:
  edge: "clamp(20px, 4.4vw, 64px)"
  header: "68px"
  card-pad: "28px"
components:
  button-route:
    backgroundColor: "{colors.route-orange}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "12px 22px"
    height: "48px"
  button-route-hover:
    backgroundColor: "{colors.route-orange-deep}"
  button-ink:
    backgroundColor: "{colors.map-ink}"
    textColor: "{colors.survey-paper}"
    rounded: "{rounded.control}"
    padding: "12px 22px"
    height: "48px"
  button-line:
    backgroundColor: "transparent"
    textColor: "{colors.map-ink}"
    rounded: "{rounded.control}"
    padding: "12px 22px"
    height: "48px"
  stop-card:
    backgroundColor: "{colors.card-paper}"
    textColor: "{colors.map-ink}"
    rounded: "{rounded.card}"
    padding: "28px 28px 24px"
    width: "460px"
  live-card:
    backgroundColor: "{colors.map-ink}"
    textColor: "{colors.night-ink}"
    rounded: "{rounded.card}"
    width: "330px"
  map-label:
    backgroundColor: "{colors.card-paper}"
    textColor: "{colors.map-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.tag}"
    padding: "3px 9px"
  map-label-now:
    backgroundColor: "{colors.danfo-yellow}"
    textColor: "{colors.map-ink}"
  tracking-input:
    backgroundColor: "{colors.survey-paper}"
    textColor: "{colors.map-ink}"
    typography: "{typography.code}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
    height: "48px"
  example-chip:
    backgroundColor: "transparent"
    textColor: "{colors.muted-ink}"
    rounded: "{rounded.pill}"
    padding: "1px 8px"
---

# Design System: Owa, Lagos in 3D

## Overview

**Creative North Star: "The Survey Map You Ride Along"**

The page is a live route map. A low-poly diorama of Lagos sits on cool survey paper, seen from above, and the camera drops to street level at each stop as you scroll. The interface around it is map furniture: stop pins, ruled lists, a dark tracking card with a live dot, labels set like a printed map. Nothing on the page is a generic product card. The 3D scene carries the story, and the HTML copy sits over it on paper-coloured cards so it always reads.

Density is calm. One stop, one idea, one card per screen. The scene is busy where Lagos is busy (Ojuelegba, Obalende) and plain where the map is plain (the lagoon). Light is the daytime map; dark is the same map at night, with street lamps and headlights lit, not an inverted palette.

It rejects an outsider's Lagos (sunset postcards, hand-painted danfo kitsch), the generic delivery-app hero (phone mockup, courier photo, three feature cards), and Pidgin used as costume.

**Key Characteristics:**
- Cool survey paper (#EEF0E8) as ground, lagoon teal water, ink text.
- Danfo yellow marks the one bus, the current stop and the stop pins.
- An orange route line fills as you scroll; the same orange is the primary action.
- Copy is real HTML on paper cards; the canvas is decoration with `aria-hidden`.
- Every code, time and status is labelled "example": Owa is a concept.

## Colors

A cool, papery map palette with two warm signals: yellow for "where the parcel is" and orange for "the route, and the action".

### Primary
- **Route Orange** (#B83A17): the route line already travelled, the primary "Send a parcel" button, the tracker caret and error border. White text on it passes AA. Deepens to **Route Orange Deep** (#96300F) on hover. At night it brightens to #F2774A with ink text.

### Secondary
- **Danfo Yellow** (#F5B700): the hero bus body (rendered as #FFD84A in 3D to survive the warm sun), the stop pins, the current stop's map label, the live dot and the parcel marker's dot.

### Tertiary
- **Lagoon Teal** (#1E5F69): the water in 3D and the focus ring in light mode. At night the text tint lifts to #7CC4CF and the focus ring becomes danfo yellow.

### Neutral
- **Survey Paper** (#EEF0E8): page ground and the hero's fade over the map.
- **Card Paper** (#F8F9F4): stop cards, panels and map labels.
- **Map Ink** (#13201F): text, the "ink" button, the live card's ground, pin outlines.
- **Ink Soft** (#33403E): ledes, stop-card body, secondary text.
- **Muted Ink** (#555F5C): placeholders, the example chip.
- **Hairline Rule** (#C9CCBF): the rule above each stop's status line and the stop-list dividers.
- **Night Paper / Night Card** (#0F1A1E / #15232A): dark theme ground and cards.

### Named Rules
**The One Bus Rule.** Danfo yellow belongs to the parcel's own bus, the current stop and the pins. The motor park at Obalende is full of danfos, but only the hero bus carries the parcel rack, and only the current stop's label turns yellow.

**The Honest Example Rule.** Any tracking code, time or status shown on the page carries an "example" chip or label. Owa has no prices, kiosks or deliveries.

## Typography

**Display Font:** Familjen Grotesk Variable (with Arial Narrow, sans-serif)
**Body Font:** Atkinson Hyperlegible Next Variable (with system-ui)
**Code Font:** Atkinson Hyperlegible Mono Variable (with ui-monospace)

**Character:** A slightly condensed, sign-painted grotesk for place names and headlines, set tight like map lettering, over a body face built to be read by anyone at a glance. Mono appears only where a real map or ticket would print figures: codes and times.

### Hierarchy
- **Display** (700, clamp(46px, 5.2vw, 78px), 0.98, -0.032em): the hero headline only.
- **Headline** (700, clamp(34px, 3.4vw, 46px), 1.05, -0.03em): "Track a parcel", "Send a parcel".
- **Title** (700, 30px, 1.05, -0.025em): place names on stop cards (Yaba, Ojuelegba).
- **Body** (400, 18px, 1.55): card copy, kept to 44ch.
- **Lede** (400, 20px): the hero's opening paragraph, 34ch.
- **Label** (700, 14px): map labels and stop features.
- **Code** (700, 13–19px mono): OW-4821, 09:12, pin numbers.

### Named Rules
**The No Eyebrow Rule.** No small uppercase kicker above a heading. The place name is the heading; the feature sits under it.

## Layout

On desktop (900px and up), copy runs in a left column up to min(520px, 40vw) plus the edge margin, and the 3D map fills the rest of a fixed full-screen stage behind it. Each story section is one viewport tall with its stop card on the left, so the map stays in view on the right. The hero's paper fades out horizontally over the map.

On phones (under 900px) the map sits under the hero copy, with the paper fading vertically (40% to 47% of the hero). Stop cards sit at the bottom of each screen so the scene above stays visible. The hero's stop list is hidden in 3D, since the five stop cards carry it. Before the 3D starts, a still poster of the exact opening frame stands in.

Page edges use `--edge: clamp(20px, 4.4vw, 64px)`; the fixed header is 68px tall (60px on phones). No sideways scroll at 375px.

## Elevation & Depth

Depth comes from the 3D scene itself: one warm sun casting soft shadows, plus hemisphere fill. The HTML layer is flat paper with one ambient shadow so cards lift just clear of the map.

### Shadow Vocabulary
- **Card lift** (`0 14px 34px -10px rgba(19,32,31,0.22), 0 2px 6px rgba(19,32,31,0.08)`): stop cards and panels. Deeper and darker at night.
- **Live card** (`0 18px 40px -12px rgba(0,0,0,0.45)`): the dark tracking card that floats bottom right.
- **Map tag** (`0 3px 8px -2px rgba(19,32,31,0.25)`): map labels and the parcel marker.

## Shapes

Softly squared: controls at 10px, cards at 14px, tags at 6px, chips fully round. The stop pin is the one signature silhouette: a teardrop (a square with 50% 50% 50% 6px corners, rotated -45°) in danfo yellow with an ink outline, the number set upright inside it. In 3D, everything is low-poly with flat faces; no bevels, no textures beyond the Kenney colour atlas.

## Components

### Buttons
- **Shape:** gently squared (10px), 48px tall, 12px × 22px padding, 700 17px body type.
- **Route (primary):** route orange with white text. "Send a parcel".
- **Ink:** map ink with paper text. Used once per screen at most.
- **Line:** 1.5px ink outline, transparent fill; hover tints 8% ink. "Follow one ↓".
- **Small:** 42px tall for the header.
- **Press:** scale(0.97) on active; colour transitions 160ms ease-out.

### Cards / Containers
- **Stop card:** card paper, 14px corners, card-lift shadow, 28px padding, max 460px wide. A pin and place name on one row, the feature under it, body copy, then a ruled status line in mono with an "example" chip.
- **Panel:** the same shell for Track and Send.

### Inputs / Fields
- **Tracking code:** paper ground, 1.5px muted border, 10px corners, 600 18px mono, upper-case, route-orange caret. On error the border turns route orange and `aria-invalid` is set; the message in a `role=status` line names the code it could not find.

### Navigation
- **Header:** fixed, 68px, paper ground. Logo with a "Concept" tag, text links (How it works, Track a parcel), a round theme toggle and a small ink "Send a parcel" button. On phones only the logo, toggle and button remain.

### Map labels (signature)
HTML tags projected onto the 3D scene so they stay sharp: card paper, 700 14px, 6px corners. The current stop turns danfo yellow. The lagoon label is italic white text with no tag. Labels hide when a card or header covers them.

### Parcel marker (signature)
On the overview, a dark OW-4821 tag on a short stem with a yellow dot marks the vehicle carrying the parcel. It fades out as the camera comes down to street level, where the bus speaks for itself.

### Live card (signature)
Dark ink card fixed bottom right: the example code, a pulsing yellow "live" dot, the current status in display type, the next step, and a five-segment progress bar in route orange.

## Do's and Don'ts

### Do:
- **Do** keep danfo yellow (#F5B700) for the hero bus, the pins and the current stop.
- **Do** label every code, time and status as an example.
- **Do** keep copy in HTML over the canvas, with a still-frame view for reduced motion and no WebGL.
- **Do** build Lagos-specific props in code (danfo with roof rack, keke, black water tanks, kiosk umbrella, traders' umbrellas, the Ojuelegba flyover, Obalende motor park) on top of CC0 Kenney kits.
- **Do** keep the Mainland dense near Yaba and Ojuelegba: shops and flats to the pavement, no bungalows or gardens.

### Don't:
- **Don't** add an eyebrow or kicker above a heading.
- **Don't** show prices, coverage or opening hours: none exist.
- **Don't** use Pidgin as decoration, sunset-postcard Lagos, or a phone-mockup delivery hero.
- **Don't** use Space Grotesk or Inter; the pairing is Familjen Grotesk with Atkinson Hyperlegible.
- **Don't** colour other buses yellow-with-cargo: only the parcel's bus has the rack.
