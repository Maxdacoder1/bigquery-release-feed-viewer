# BigQuery Release Notes Hub 🚀

A premium, modern web application designed using Python **Flask** on the backend and plain vanilla **HTML5**, **JavaScript (ES6)**, and **CSS3** on the frontend. It fetches official BigQuery release notes from the Google Cloud RSS feed, splits them into distinct, interactive cards, and allows users to easily search, filter, select, and share updates to X (formerly Twitter).

---

## 📸 Application Snapshots

### 1. Release Notes Timeline Dashboard
A sleek, slate-dark dashboard featuring real-time keyword search, categories filter sidebar (Features, Breaking, Issues, Announcements, Changes), sort orders, and timeline connectors showing release note cards.
![Release Notes Timeline Dashboard](static/img/dashboard.jpg)

### 2. Live Tweet Composer Modal
An interactive modal presenting a safe character-length tweet draft (limited to 280 characters), a tweet card preview, a circular SVG progress tracker, clipboard copying, and direct X/Twitter intent sharing.
![Tweet Composer Modal](static/img/composer.jpg)

---

## ✨ Features

- **Section Splitting**: Parses date-grouped RSS entries and isolates distinct sub-updates (e.g. splitting multiple features or bug fixes listed under a single day's update), enabling granular sharing.
- **In-Memory Cache**: Implements an in-memory server cache to minimize network latency and RSS feed querying, with force-refreshing parameters.
- **Timeline Visualization**: Interactive timeline connecting cards with color-coded dot badges mapping to the severity/category of the update.
- **Dynamic Checkbox Selection**: Select single or multiple updates to draft tweets. Glow indicators outline selected cards.
- **Floating Action Bar**: Displays selection count and quick actions for bulk drafting.
- **Responsive Design**: Clean dual-column design that collapses into an organized scrollable list on mobile viewports.

---

## 🛠️ Technology Stack

- **Backend**: Python 3.14+, Flask 3.0+
- **HTML Parsing**: BeautifulSoup4 (bs4), xml.etree.ElementTree
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom properties, HSL theme), Vanilla JS (ES6)
- **Icons**: Hand-drawn inline SVGs for independent rendering
- **Typography**: Inter (Google Fonts) & JetBrains Mono for code blocks

---

## 🚀 Setup & Execution

### 1. Install Dependencies
Run pip to install the required backend modules:
```bash
pip install flask requests beautifulsoup4
```

### 2. Start the Application
Execute the Flask server:
```bash
python app.py
```
Visit the local server in your browser:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📂 Project Directory Structure

```text
bigquery_release_notes/
│
├── app.py                  # Flask Application & XML Parser
├── .gitignore              # Local Git ignore guidelines
├── README.md               # App specifications & Snapshots
│
├── templates/
│   └── index.html          # Main HTML Dashboard and Composer Markup
│
└── static/
    ├── css/
    │   └── style.css       # Slate-dark stylesheet and animations
    ├── js/
    │   └── app.js          # Main client-side state controller & composers
    └── img/
        ├── dashboard.jpg   # Mockup of Dashboard UI
        └── composer.jpg    # Mockup of Tweet Composer UI
```
