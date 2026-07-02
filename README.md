# Copy Design

So look. We've all been there. You see a beautifully crafted website, a snappy animation, or a perfectly spaced layout, and you want to know exactly how they did it. Not just the CSS. The structure. The interactions.

That is exactly what Copy Design does. It's a Chrome extension that acts like a magic wand for frontend developers. You select an element, record the interaction, and it extracts the exact DOM skeleton, styles, and animation timelines into a clean payload you can feed straight into your favorite AI.

It is fast. It is clean. And it saves you hours of digging through DevTools.

## Installation

Getting this set up on your machine takes about 30 seconds.

1. Download or clone this repository to your local machine.
2. Open Chrome and navigate to `chrome://extensions/`.
3. Toggle "Developer mode" in the top right corner.
4. Click "Load unpacked" and select the folder containing this extension.

That is it. You will now see the Copy Design logo in your extensions bar. Pin it for easy access.

## How It Works

1. Click the extension icon to enter Selection Mode.
2. Hover over any element you want to capture. Press `Ctrl+A` to expand your selection outwards to parent containers.
3. Hit `Enter` to lock it in and start recording.
4. Interact with the element (click it, hover it, trigger its animations). You will see a live event feed counting your interactions.
5. Click **FINISH & GENERATE TRACE**.
6. Copy the generated payload to your clipboard.

## Try It Out

Want to see the magic happen? Copy a trace from the extension, open up your favorite AI (like ChatGPT or Claude), and paste one of these prompts along with your trace data.

**Prompt 1: The Instant Localhost Preview**
> I am pasting a raw DOM skeleton and interaction trace. Reverse engineer it into a pixel perfect React component using Tailwind CSS. 
> 
> Also, give me the exact terminal commands to spin up a quick Vite project on localhost and paste the code into App.jsx, so I can see it working immediately.

**Prompt 2: The Framework Detective**
> I am pasting a DOM skeleton and interaction trace. Look closely at the classes and infer the original tech stack (React, Vue, Tailwind, etc). Recreate the exact layout, styles, SVGs, and interactive hover states using that stack. 
> 
> Provide a single, runnable HTML file with CDN links so I can double click it and experience the design instantly.

Alright, that's been it. Enjoy building. Peace.
