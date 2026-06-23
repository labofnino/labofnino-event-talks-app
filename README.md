# BigQuery Release Radar 🚀

A premium web application built with **Python Flask** and **Vanilla HTML, CSS, and JavaScript** that fetches Google BigQuery release notes and allows you to select specific updates to tweet about.

## Core Features

- **Live RSS Fetching**: Dynamically fetches release notes directly from [Google's Official BigQuery Feeds](https://docs.cloud.google.com/feeds/bigquery-release-notes.xml).
- **In-Memory Smart Caching**: Caches feed contents on the server for 5 minutes to prevent redundant network calls, with a manual force-refresh mechanism.
- **Glassmorphic UI**: Beautiful responsive design with dark mode styling, linear gradients, drift glowing background blobs, and micro-animations.
- **Granular Update Selector**: Parse the release notes and automatically make each individual paragraph or list item selectable. Hover highlights the element with interactive overlays.
- **Interactive Tweet Composer Sidebar**:
  - Live draft sync as items are selected/deselected.
  - Live character count validator.
  - Circular SVG progress ring indicating remaining character capacity (similar to Twitter's native UI).
  - Toggles to auto-append source release URLs or `#BigQuery #GoogleCloud` hashtags.
  - Generates Twitter Web Intent to open the compose window in a secure modal/popup.

## Project Structure

```text
bq-release-notes/
├── .venv/                 # Python Virtual Environment
├── app.py                 # Flask server & Feed Parser
├── README.md              # Documentation
├── static/
│   ├── css/
│   │   └── style.css      # Core styles & layout animations
│   └── js/
│       └── main.js        # Selection tracking & composer controller
└── templates/
    └── index.html         # Main dashboard template
```

## Getting Started

### Prerequisites

- Python 3.8+ (Tested on Python 3.11)

### Setup & Installation

1. Navigate to the project directory:
   ```bash
   cd /Users/nino/agy2-projects/agy-cli-projects/bq-release-notes
   ```

2. Activate the virtual environment:
   ```bash
   source .venv/bin/activate
   ```

3. Run the Flask development server:
   ```bash
   python app.py
   ```

4. Open your browser and navigate to:
   ```text
   http://127.0.0.1:5001
   ```

## Interface Details

1. **Dashboard Header**: Displays the application status (last refreshed time) and a manual "Refresh" button. When clicked, it spins and triggers a force refresh from the Google feed.
2. **Timeline View**: Renders cards representing days of updates. Within each card, different update categories (e.g., *Feature*, *Changed*, *Deprecated*) are displayed with custom colored badges.
3. **Selectable Elements**: Hovering over paragraphs or list items displays a highlighted border and a floating "+ Select" badge. Clicking selects the block, turning its border solid cyan and updating the selection in the sidebar composer.
4. **Composer**: Shows a preview of the tweet text, dynamically calculating length. Disables tweeting if it exceeds 280 characters. Opens a Twitter/X intent window to publish the tweet with a single click.
