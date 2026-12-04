// Generates sample notes for the screenshots of the README and the plugin
// page, so that nobody's own notes are shown:
//   test-notes/Sample Notes/
// Import it into Joplin right after making it:
//   File > Import > MD - Markdown + Front Matter (Directory), then choose
//   that folder.
// Joplin makes a notebook "Sample Notes" with sub-notebooks (Work, Travel,
// Recipes, ...). 50 notes, updated from "just now" to 14 days ago (the dates
// count from when this script runs), with images, tables, a Mermaid diagram,
// math, code and a few to-dos.
//
// The front matter gives each note its title, update time ("updated"), tags,
// and makes the to-dos ("completed?"). Joplin's importer reads them
// (packages/lib/utils/frontMatter.ts).
//
// Usage: node scripts/make-sample-notes.mjs [--out test-notes]
// The images are drawn by this script (no other packages, no downloads).

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function option(name, fallback) {
	const index = process.argv.indexOf(`--${name}`);
	return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const outDir = option('out', 'test-notes');
const root = path.join(outDir, 'Sample Notes');

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// ---------------------------------------------------------------------------
// Images: drawn at twice the size, then halved (smooth edges).

function crc32(buffer) {
	let crc = ~0;
	for (const byte of buffer) {
		crc ^= byte;
		for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
	}
	return ~crc >>> 0;
}

function chunk(type, data) {
	const length = Buffer.alloc(4);
	length.writeUInt32BE(data.length);
	const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(body));
	return Buffer.concat([length, body, crc]);
}

class Canvas {
	constructor(width, height) {
		this.w = width * 2;
		this.h = height * 2;
		this.px = new Float64Array(this.w * this.h * 3);
	}

	set(x, y, [r, g, b], alpha = 1) {
		if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
		const i = (y * this.w + x) * 3;
		this.px[i] += (r - this.px[i]) * alpha;
		this.px[i + 1] += (g - this.px[i + 1]) * alpha;
		this.px[i + 2] += (b - this.px[i + 2]) * alpha;
	}

	// Fills every pixel for which colorAt(x, y) (in output size units) gives a color.
	paint(colorAt, alpha = 1) {
		for (let y = 0; y < this.h; y++) {
			for (let x = 0; x < this.w; x++) {
				const c = colorAt(x / 2, y / 2);
				if (c) this.set(x, y, c, alpha);
			}
		}
	}

	rect(x0, y0, x1, y1, color, alpha = 1) {
		for (let y = Math.round(y0 * 2); y < Math.round(y1 * 2); y++) {
			for (let x = Math.round(x0 * 2); x < Math.round(x1 * 2); x++) this.set(x, y, color, alpha);
		}
	}

	roundRect(x0, y0, x1, y1, radius, color, alpha = 1) {
		this.paint((x, y) => {
			if (x < x0 || x >= x1 || y < y0 || y >= y1) return null;
			const cx = Math.min(Math.max(x, x0 + radius), x1 - radius);
			const cy = Math.min(Math.max(y, y0 + radius), y1 - radius);
			return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2 ? color : null;
		}, alpha);
	}

	circle(cx, cy, radius, color, alpha = 1) {
		this.paint((x, y) => ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2 ? color : null), alpha);
	}

	png() {
		const width = this.w / 2;
		const height = this.h / 2;
		const rows = [];
		for (let y = 0; y < height; y++) {
			const row = Buffer.alloc(1 + width * 3);
			for (let x = 0; x < width; x++) {
				for (let c = 0; c < 3; c++) {
					let sum = 0;
					for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) sum += this.px[((y * 2 + dy) * this.w + x * 2 + dx) * 3 + c];
					row[1 + x * 3 + c] = Math.max(0, Math.min(255, Math.round(sum / 4)));
				}
			}
			rows.push(row);
		}
		const header = Buffer.alloc(13);
		header.writeUInt32BE(width, 0);
		header.writeUInt32BE(height, 4);
		header[8] = 8;
		header[9] = 2;
		return Buffer.concat([
			Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
			chunk('IHDR', header),
			chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
			chunk('IEND', Buffer.alloc(0)),
		]);
	}
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// Mountains at sunset (Kyoto, Arashiyama).
function sunsetImage() {
	const W = 640, H = 360;
	const c = new Canvas(W, H);
	c.paint((x, y) => {
		const t = y / H;
		return t < 0.55 ? mix(hex('#3b2c6b'), hex('#f08a5d'), t / 0.55) : mix(hex('#f08a5d'), hex('#f9c784'), (t - 0.55) / 0.45);
	});
	c.circle(430, 200, 46, hex('#ffe3a3'));
	const ridges = [
		{ base: 230, amp: 34, f: [0.011, 0.027], color: '#7a4f7f' },
		{ base: 262, amp: 28, f: [0.014, 0.031], color: '#553c6b' },
		{ base: 300, amp: 22, f: [0.018, 0.041], color: '#2f2747' },
	];
	for (const r of ridges) {
		c.paint((x, y) => {
			const top = r.base - r.amp * (Math.sin(x * r.f[0] + r.base) * 0.7 + Math.sin(x * r.f[1]) * 0.3);
			return y >= top ? hex(r.color) : null;
		});
	}
	// The river.
	c.paint((x, y) => (y > 326 ? mix(hex('#3a2f55'), hex('#c98a6b'), (y - 326) / 60) : null));
	// The sun's reflection on the water.
	c.paint((x, y) => (y > 330 && Math.abs(x - 430) < 40 - (y - 330) * 0.6 && Math.floor(y / 4) % 2 === 0 ? hex('#ffe3a3') : null), 0.55);
	return c.png();
}

// Bar chart of the sprint (Project Aurora).
function chartImage() {
	const W = 640, H = 360;
	const c = new Canvas(W, H);
	c.rect(0, 0, W, H, hex('#ffffff'));
	for (let i = 0; i <= 5; i++) c.rect(60, 50 + i * 50, 610, 51 + i * 50, hex('#e3e7ee'));
	c.rect(60, 50, 61, 300, hex('#9aa5b5'));
	c.rect(60, 300, 610, 302, hex('#9aa5b5'));
	const planned = [8, 10, 9, 12, 11, 13];
	const done = [7, 10, 8, 12, 12, 14];
	for (let i = 0; i < 6; i++) {
		const x = 85 + i * 88;
		c.roundRect(x, 300 - planned[i] * 17, x + 30, 300, 4, hex('#b8c7e0'));
		c.roundRect(x + 34, 300 - done[i] * 17, x + 64, 300, 4, hex('#3b6fd8'));
	}
	return c.png();
}

// Garden beds seen from above.
function gardenImage() {
	const W = 640, H = 400;
	const c = new Canvas(W, H);
	c.paint((x, y) => mix(hex('#8fbf6a'), hex('#6fa356'), 0.5 + 0.5 * Math.sin(x * 0.05) * Math.sin(y * 0.07)));
	c.rect(300, 0, 340, H, hex('#d9c7a1'));
	const beds = [[30, 30, 270, 170], [30, 210, 270, 370], [370, 30, 610, 170], [370, 210, 610, 370]];
	for (const [x0, y0, x1, y1] of beds) {
		c.roundRect(x0, y0, x1, y1, 10, hex('#7a5a3a'));
		c.roundRect(x0 + 8, y0 + 8, x1 - 8, y1 - 8, 6, hex('#5e4228'));
	}
	const plant = (x0, y0, x1, y1, color, r) => {
		for (let y = y0 + 30; y < y1 - 15; y += 38) for (let x = x0 + 30; x < x1 - 15; x += 42) c.circle(x, y, r, hex(color));
	};
	plant(30, 30, 270, 170, '#2e8b3d', 14);
	plant(30, 210, 270, 370, '#d6453d', 11);
	plant(370, 30, 610, 170, '#4fae58', 12);
	plant(370, 210, 610, 370, '#e9b949', 10);
	return c.png();
}

// The sea at Shirahama.
function oceanImage() {
	const W = 640, H = 360;
	const c = new Canvas(W, H);
	c.paint((x, y) => {
		if (y < 150) return mix(hex('#7cc6f2'), hex('#dff3ff'), y / 150);
		const wave = 260 + 10 * Math.sin(x * 0.03) + 6 * Math.sin(x * 0.07 + 1);
		if (y < wave) return mix(hex('#1d7fb8'), hex('#45b3d8'), (y - 150) / 110);
		if (y < wave + 8) return hex('#f4fbff');
		return mix(hex('#f0dcae'), hex('#e3c88e'), (y - wave) / 100);
	});
	c.circle(120, 70, 30, hex('#fff6d6'));
	for (let i = 0; i < 6; i++) c.paint((x, y) => (Math.abs(y - (170 + i * 15 + 3 * Math.sin(x * 0.05 + i))) < 1.2 ? hex('#8fd3ee') : null), 0.6);
	return c.png();
}

// Swatches of a color palette.
function paletteImage() {
	const W = 640, H = 240;
	const c = new Canvas(W, H);
	c.rect(0, 0, W, H, hex('#fbfaf7'));
	const colors = ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'];
	colors.forEach((color, i) => c.roundRect(30 + i * 120, 40, 130 + i * 120, 200, 12, hex(color)));
	return c.png();
}

// ---------------------------------------------------------------------------
// The notes: [file path, title, body, options]. Newest first: the first ones
// are at the top of the list and the grid in the screenshots.

const notes = [];
const add = (file, title, body, options = {}) => notes.push({ file, title, body: body.trim(), ...options });

add('Travel/Kyoto 2026/Day 3 - Arashiyama.md', 'Day 3 - Arashiyama', `
# Day 3 - Arashiyama

![Sunset over the mountains in Arashiyama](../../images/sunset.png)

Took the early train from Kyoto Station and got to the bamboo grove before the crowds. The light at 7:30 was perfect.

## Plan

- [x] Bamboo grove (go early!)
- [x] Tenryu-ji garden
- [x] Lunch: yudofu near the station
- [ ] Togetsukyo Bridge at sunset
- [ ] Hozugawa river boat (book for Friday)

## Notes

- The **Okochi Sanso** villa is worth the entrance fee: tea and a view over the whole city.
- Rent a bike next time; the area is bigger than it looks on the map.
`, { tags: ['travel', 'kyoto'] });

add('Work/Project Aurora/Sprint 14 review.md', 'Sprint 14 review', `
# Sprint 14 review

![Planned and completed story points per sprint](../../images/sprint-chart.png)

Velocity is stable: **14 points** done against 13 planned.

| Item | Owner | Status |
| --- | --- | --- |
| Offline sync for drafts | Mia | Done |
| Search filters | Ken | Done |
| Export to PDF | Sara | In review |
| Onboarding tour | Leo | Moved to sprint 15 |

## What went well

- Pairing on the sync conflicts saved us two days.
- The new test data set caught three regressions before release.

## To improve

- Reviews waited too long on Thursday. Try a review rotation.
`, { tags: ['aurora', 'sprint'] });

add('Recipes/Weeknight miso salmon.md', 'Weeknight miso salmon', `
# Weeknight miso salmon

Ready in 25 minutes. Serves 2.

## Ingredients

- 2 salmon fillets
- 2 tbsp white miso
- 1 tbsp mirin
- 1 tsp soy sauce
- 1 tsp grated ginger
- Spring onions and sesame seeds

## Steps

1. Mix the miso, mirin, soy sauce and ginger.
2. Spread it on the salmon and leave for 10 minutes.
3. Bake at 200 °C for 12 minutes, then grill for 2 minutes until it caramelizes.
4. Top with spring onions and sesame seeds.

> Serve with rice and quick pickled cucumber.
`, { tags: ['recipe', 'dinner'] });

add('Work/Project Aurora/Release flow.md', 'Release flow', `
# Release flow

\`\`\`mermaid
graph LR
  A[Feature branch] --> B{Review}
  B -->|Approved| C[Main]
  B -->|Changes| A
  C --> D[Beta build]
  D --> E{QA sign-off}
  E -->|Yes| F[Release]
  E -->|No| A
\`\`\`

- Beta builds go out every **Tuesday**.
- A release needs sign-off from QA and one product owner.
- Hotfixes skip the beta, but still need a review.
`, { tags: ['aurora', 'process'] });

add('Garden/Spring planting plan.md', 'Spring planting plan', `
# Spring planting plan

![The four beds seen from above](../images/garden.png)

| Bed | Crop | Sow | Harvest |
| --- | --- | --- | --- |
| North-west | Kale, chard | March | May - October |
| South-west | Tomatoes | April (seedlings) | July - September |
| North-east | Lettuce, peas | March | May - June |
| South-east | Squash, marigolds | May | August - October |

- [x] Order seeds
- [x] Add compost to all beds
- [ ] Build the trellis for the peas
- [ ] Put up the net against birds
`, { tags: ['garden'] });

add('Personal/Weekend errands.md', 'Weekend errands', `
- [ ] Pick up the dry cleaning
- [ ] Return the library books
- [x] Buy a birthday present for Hana
- [ ] Get the bike tyres pumped
- [ ] Call the plumber about the kitchen tap
`, { todo: true, tags: ['errands'] });

add('Reading/The Design of Everyday Things.md', 'The Design of Everyday Things', `
# The Design of Everyday Things - Don Norman

## Key ideas

- **Affordances** tell what an object can do; **signifiers** tell where to act.
- Good design makes the right action obvious and the wrong action hard.
- When people make mistakes, look for the design problem first.

## Quotes

> "Design is really an act of communication, which means having a deep understanding of the person with whom the designer is communicating."

## To try at work

1. Review the settings screen with the "seven stages of action".
2. Replace the two icon-only buttons with labels.
`, { tags: ['books', 'design'] });

add('Ideas/Color palette for the blog.md', 'Color palette for the blog', `
# Color palette for the blog

![Five colors of the palette](../images/palette.png)

| Name | Hex | Use |
| --- | --- | --- |
| Deep sea | \`#264653\` | Text, header |
| Teal | \`#2a9d8f\` | Links |
| Sand | \`#e9c46a\` | Highlights |
| Apricot | \`#f4a261\` | Buttons |
| Coral | \`#e76f51\` | Alerts |

\`\`\`css
:root {
  --color-text: #264653;
  --color-link: #2a9d8f;
  --color-accent: #f4a261;
}
\`\`\`
`, { tags: ['blog', 'design'] });

add('Travel/Shirahama beach day.md', 'Shirahama beach day', `
# Shirahama beach day

![The sea and the white sand at Shirahama](../images/ocean.png)

The sand really is white. Water still cold, but fine for a short swim.

- Sakino-yu onsen: an open-air bath right on the rocks by the sea.
- Lunch at the fish market: tuna bowl, very fresh.
- The last bus back leaves at **18:40**.
`, { tags: ['travel'] });

add('Work/Team/1-1 with Mia.md', '1:1 with Mia', `
# 1:1 with Mia

## Updates

- Offline sync is done; she wants to write a short post about the conflict rules.
- Interested in leading the accessibility review next quarter.

## Actions

- [ ] Share the conference budget for October
- [ ] Introduce her to the design system team
- [x] Approve the training course
`, { tags: ['team'] });

add('Work/Budget Q3.md', 'Budget Q3', `
# Budget Q3

| Category | Planned | Spent | Left |
| --- | ---: | ---: | ---: |
| Cloud hosting | 4,200 | 3,950 | 250 |
| Licences | 1,800 | 1,800 | 0 |
| Training | 1,200 | 640 | 560 |
| Events | 2,500 | 1,100 | 1,400 |
| **Total** | **9,700** | **7,490** | **2,210** |

Hosting costs grow about 3 % a month:

$$
C_n = C_0 \\times (1 + 0.03)^n
$$

At that rate, Q4 hosting will be about **4,330**.
`, { tags: ['budget'] });

add('Recipes/Sourdough schedule.md', 'Sourdough schedule', `
# Sourdough schedule

| Time | Step |
| --- | --- |
| Fri 21:00 | Feed the starter |
| Sat 09:00 | Mix flour and water (autolyse) |
| Sat 10:00 | Add starter and salt |
| Sat 10:30 - 13:00 | Four sets of stretch and folds |
| Sat 13:00 - 17:00 | Bulk rise |
| Sat 17:30 | Shape, then into the fridge |
| Sun 08:00 | Bake: 250 °C with lid 20 min, 230 °C without lid 25 min |

Hydration this time: **75 %**. The crumb was more open than last week.
`, { tags: ['recipe', 'baking'] });

add('Ideas/App idea - plant watering reminder.md', 'App idea: plant watering reminder', `
# App idea: plant watering reminder

Each plant gets a card with a photo, the light it needs and how often to water.

## Features

1. Reminders that follow the season (less water in winter).
2. "Snooze until it rains" for balcony plants.
3. A history of when each plant was watered and repotted.

## Open questions

- Use the phone's light sensor to suggest a good spot?
- Share a plant list with the family?
`, { tags: ['ideas'] });

add('Work/Project Aurora/API design notes.md', 'API design notes', `
# API design notes

Endpoints for the drafts service:

\`\`\`http
GET    /v2/drafts?updatedSince=2026-11-01
POST   /v2/drafts
PATCH  /v2/drafts/{id}
DELETE /v2/drafts/{id}
\`\`\`

- Use **ETag** headers so that two devices do not overwrite each other.
- Return \`409 Conflict\` with both versions; the client shows a merge view.
- Page with a cursor, not with offsets.
`, { tags: ['aurora', 'api'] });

add('Personal/Gift ideas.md', 'Gift ideas', `
# Gift ideas

| Who | Idea | Budget |
| --- | --- | --- |
| Hana | Watercolour set | 40 |
| Dad | Hiking socks + map case | 35 |
| Ren | Board game "Cascadia" | 45 |
| Aya | Ceramic mug from the market | 25 |

Wrap them in the furoshiki from the Kyoto trip.
`, { tags: ['personal'] });

add('Garden/Tomato diary.md', 'Tomato diary', `
# Tomato diary

- **Week 1**: seedlings in, 15 cm tall. Watered every evening.
- **Week 2**: first flowers on the cherry tomatoes. Added stakes.
- **Week 3**: pinched out the side shoots. Leaves a bit yellow - feed with comfrey tea.

Next: mulch with straw before the hot days.
`, { tags: ['garden'] });

add('Reading/Atomic Habits.md', 'Atomic Habits', `
# Atomic Habits - James Clear

1. Make it obvious.
2. Make it attractive.
3. Make it easy.
4. Make it satisfying.

**Habit stacking**: "After I pour my morning coffee, I will write three lines in my journal."

Trying: put the running shoes next to the door the night before.
`, { tags: ['books'] });

add('Work/Team/Onboarding checklist.md', 'Onboarding checklist', `
# Onboarding checklist

## First day

- [x] Laptop and accounts
- [x] Welcome lunch with the team
- [ ] Walk through the architecture diagram

## First week

- [ ] Pair on one small bug fix
- [ ] Read the release flow
- [ ] Set up a 1:1 schedule
`, { todo: true, tags: ['team'] });

add('Travel/Kyoto 2026/Packing list.md', 'Packing list', `
# Packing list

- [x] Passport and rail pass
- [x] Comfortable walking shoes
- [x] Power adapter
- [ ] Small towel (for temples and onsen)
- [ ] Coin purse
- [ ] Rain jacket
`, { todo: true, done: true, tags: ['travel', 'kyoto'] });

add('Travel/Kyoto 2026/Day 2 - Higashiyama.md', 'Day 2 - Higashiyama', `
# Day 2 - Higashiyama

Walked from Kiyomizu-dera down Sannenzaka and Ninenzaka to Yasaka Shrine.

- Kiyomizu-dera: the wooden stage is open again after the repairs.
- Bought **yatsuhashi** for the office.
- Dinner in Gion: obanzai, small seasonal dishes.

Steps today: 23,410.
`, { tags: ['travel', 'kyoto'] });

add('Recipes/Green curry.md', 'Green curry', `
# Green curry

- 400 ml coconut milk
- 2 tbsp green curry paste
- Chicken thighs or tofu
- Aubergine, bamboo shoots, Thai basil
- Fish sauce, palm sugar, lime

Fry the paste in the thick part of the coconut milk first, until it smells fragrant. Then add the rest.
`, { tags: ['recipe', 'dinner'] });

add('Ideas/Blog post drafts.md', 'Blog post drafts', `
# Blog post drafts

1. **What I learned from 100 days of journaling**
2. **A small garden in a rented flat**
3. **Kyoto in four days, without the crowds**
4. **Why our team writes release notes first**

Start with number 3 while the photos are fresh.
`, { tags: ['blog'] });

add('Work/Project Aurora/Retro notes.md', 'Retro notes', `
# Retro notes

| Keep | Drop | Try |
| --- | --- | --- |
| Pairing on hard bugs | Long status meetings | Review rotation |
| Demo every Friday | Manual test checklist | Test data generator |
| Short design docs | | Async stand-up on Mondays |
`, { tags: ['aurora', 'sprint'] });

add('Reading/Podcast notes.md', 'Podcast notes', `
# Podcast notes

**Episode: "Deep work in a noisy office"**

- Block 90 minutes in the calendar and treat it like a meeting.
- Batch messages twice a day.
- Keep a "parking lot" note for ideas that pop up while focusing.
`, { tags: ['learning'] });

add('Personal/Health check.md', 'Dentist appointment', `
Dentist on Thursday at 16:30. Bring the insurance card.
`, { todo: true, tags: ['personal'] });

add('Garden/Compost notes.md', 'Compost notes', `
# Compost notes

- Green (nitrogen): vegetable scraps, coffee grounds, grass clippings.
- Brown (carbon): dry leaves, cardboard, straw.
- Aim for about **1 part green to 2 parts brown**.
- Turn it every two weeks; it should feel like a wrung-out sponge.
`, { tags: ['garden'] });

add('Work/Team/Hiring plan.md', 'Hiring plan', `
# Hiring plan

| Role | Level | Start | Status |
| --- | --- | --- | --- |
| Front-end developer | Senior | January | Interviews |
| QA engineer | Mid | February | Job ad ready |
| Designer | Mid | March | Draft |

Interview steps: intro call, take-home task (max 3 hours), team interview.
`, { tags: ['team'] });

add('Ideas/Weekend project - bookshelf.md', 'Weekend project: bookshelf', `
# Weekend project: bookshelf

- Pine boards, 18 mm, cut to 80 cm
- 4 shelves, 28 cm apart
- Finish: hard wax oil, two coats

Total cost: about 70.
`, { tags: ['ideas', 'diy'] });

add('Reading/Reading list.md', 'Reading list', `
# Reading list

- [x] The Design of Everyday Things
- [x] Atomic Habits
- [ ] The Pragmatic Programmer
- [ ] Braiding Sweetgrass
- [ ] The Overstory
- [ ] Four Thousand Weeks
`, { tags: ['books'] });

add('Work/Project Aurora/Launch checklist.md', 'Launch checklist', `
# Launch checklist

- [x] Release notes written
- [x] Support team briefed
- [ ] App store screenshots updated
- [ ] Blog post scheduled
- [ ] Monitor errors for 48 hours
`, { todo: true, tags: ['aurora'] });

add('Travel/Kyoto 2026/Day 1 - Arrival.md', 'Day 1 - Arrival', `
# Day 1 - Arrival

Landed at Kansai at 14:10, Haruka express to Kyoto, hotel near Shijo.

- Evening walk along the Kamo river.
- Nishiki market closes early (around 18:00) - go tomorrow morning.
`, { tags: ['travel', 'kyoto'] });

add('Recipes/Overnight oats.md', 'Overnight oats', `
# Overnight oats

- 50 g oats
- 150 ml milk or yoghurt
- 1 tbsp chia seeds
- Honey, berries, a pinch of cinnamon

Mix in a jar, leave in the fridge overnight.
`, { tags: ['recipe', 'breakfast'] });

add('Work/Project Aurora/Design review - search.md', 'Design review: search', `
# Design review: search

## Decisions

1. Filters stay visible on wide screens and fold into a sheet on phones.
2. Recent searches are kept on the device only.
3. Results show the matching words in **bold**.

## Follow-ups

- [ ] Ken: try fuzzy matching for typos
- [ ] Sara: empty state illustration
- [x] Mia: check the keyboard navigation
`, { tags: ['aurora', 'design'] });

add('Personal/Movie night list.md', 'Movie night list', `
# Movie night list

| Film | Who suggested | Watched |
| --- | --- | --- |
| My Neighbor Totoro | Hana | Yes |
| Perfect Days | Ren | Yes |
| Paddington 2 | Aya | No |
| The Secret Life of Walter Mitty | Me | No |

Snacks: popcorn with nori and butter.
`, { tags: ['personal'] });

// Notes made from patterns, for a list as long as a real one.
const journal = [
	['Quiet morning. Wrote for twenty minutes before work and finally finished the draft about the garden.', 'Feeling: calm'],
	['Busy day of meetings. The sprint review went well; the chart made the progress easy to see.', 'Feeling: tired but happy'],
	['Rain all day. Baked bread and read on the sofa.', 'Feeling: cozy'],
	['Ran 5 km along the river. New best time: 27:40.', 'Feeling: energetic'],
	['Dinner with Hana and Ren. We planned a hike for next month.', 'Feeling: grateful'],
	['Spent the evening sorting the photos from Kyoto.', 'Feeling: nostalgic'],
	['Long call with Dad. The garden at home is full of tomatoes already.', 'Feeling: content'],
];
journal.forEach(([text, feeling], i) => add(`Personal/Journal/Journal ${i + 1}.md`, `Journal - entry ${journal.length - i}`, `
# Journal

${text}

- ${feeling}
- Grateful for: ${['coffee', 'friends', 'a good book', 'the rain', 'a long walk', 'good food', 'family'][i]}
`, { tags: ['journal'] }));

const standups = [
	['Finished the search filters.', 'Write tests for the date filter.', 'None'],
	['Fixed the sync conflict on tablets.', 'Help Sara with the PDF export.', 'Waiting for the API key from IT'],
	['Reviewed three pull requests.', 'Start the onboarding tour.', 'None'],
	['Paired with Leo on the cache bug.', 'Update the release notes.', 'Beta build failed once - flaky test?'],
	['Wrote the API design notes.', 'Discuss ETags with the backend team.', 'None'],
];
standups.forEach(([yesterday, today, blockers], i) => add(`Work/Stand-ups/Stand-up ${i + 1}.md`, `Stand-up notes ${standups.length - i}`, `
# Stand-up

| | |
| --- | --- |
| Yesterday | ${yesterday} |
| Today | ${today} |
| Blockers | ${blockers} |
`, { tags: ['standup'] }));

const workouts = [
	['Run', '5.2 km', '28:10'], ['Yoga', '45 min', 'Hips and back'], ['Cycling', '18 km', '52:30'], ['Swim', '1,000 m', '31:00'],
];
workouts.forEach(([type, amount, detail], i) => add(`Personal/Workouts/Workout ${i + 1}.md`, `Workout - ${type}`, `
# Workout - ${type}

- Distance / time: **${amount}**
- Notes: ${detail}
- Next: ${['intervals on Thursday', 'add a short meditation', 'try the hill route', 'work on the turns'][i]}
`, { tags: ['health'] }));

// Most notes are recent, fewer as they get older: from 2 minutes to 14 days ago.
if (notes.length !== 50) throw new Error(`expected 50 notes, got ${notes.length}`);
const ages = notes.map((_, i) => Math.round(2 * MINUTE + (14 * DAY - 2 * MINUTE) * (i / (notes.length - 1)) ** 1.7));

// ---------------------------------------------------------------------------

fs.rmSync(root, { recursive: true, force: true });
fs.mkdirSync(path.join(root, 'images'), { recursive: true });
const images = { 'sunset.png': sunsetImage, 'sprint-chart.png': chartImage, 'garden.png': gardenImage, 'ocean.png': oceanImage, 'palette.png': paletteImage };
for (const [name, draw] of Object.entries(images)) fs.writeFileSync(path.join(root, 'images', name), draw());

const now = Date.now();
const iso = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
notes.forEach((note, i) => {
	const updated = now - ages[i];
	const created = updated - (2 + (i % 5)) * DAY;
	const front = [
		'---',
		`title: ${JSON.stringify(note.title)}`,
		`updated: ${iso(updated)}`,
		`created: ${iso(created)}`,
	];
	if (note.todo) front.push(`completed?: ${note.done ? 'yes' : 'no'}`);
	if (note.tags && note.tags.length) front.push('tags:', ...note.tags.map(t => `  - ${t}`));
	front.push('---', '');
	const file = path.join(root, note.file);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, `${front.join('\n')}\n${note.body}\n`);
	const time = new Date(updated);
	fs.utimesSync(file, time, time);
});

console.log(`${notes.length} notes written to ${root}`);
console.log('Import now: File > Import > MD - Markdown + Front Matter (Directory), and choose that folder.');
