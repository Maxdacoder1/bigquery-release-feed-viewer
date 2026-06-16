import os
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
import time
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# In-memory cache setup
CACHE_TIMEOUT = 3600  # 1 hour in seconds
cache = {
    'data': None,
    'last_fetched': 0
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_html_to_text(html_content):
    """Converts HTML content to clean plain text for Tweet previews."""
    if not html_content:
        return ""
    soup = BeautifulSoup(html_content, 'html.parser')
    
    # Replace links with text + space
    for a in soup.find_all('a'):
        a.replace_with(f"{a.get_text()} ")
        
    # Replace code block formatting
    for code in soup.find_all('code'):
        code.replace_with(f"`{code.get_text()}`")
        
    text = soup.get_text()
    # Replace multiple spaces/newlines with single spaces
    text = " ".join(text.split())
    return text

def parse_release_notes():
    """Fetches the XML feed, parses it, and splits entries by update type headings."""
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    
    req = urllib.request.Request(FEED_URL, headers=headers)
    with urllib.request.urlopen(req, timeout=15) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = root.findall('atom:entry', ns)
    updates_list = []
    
    for entry_idx, entry in enumerate(entries):
        title_el = entry.find('atom:title', ns)
        date_str = title_el.text.strip() if title_el is not None else "Unknown Date"
        
        updated_el = entry.find('atom:updated', ns)
        updated_iso = updated_el.text.strip() if updated_el is not None else ""
        
        link_el = entry.find('atom:link', ns)
        entry_link = link_el.attrib.get('href', '') if link_el is not None else ""
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        if not content_html:
            continue
            
        soup = BeautifulSoup(content_html, 'html.parser')
        
        # Group elements by heading tags (h1, h2, h3, h4)
        current_type = "Feature"  # default type
        current_content_parts = []
        entry_updates = []
        
        # Traverse the top-level HTML tags
        for element in soup.contents:
            if element.name in ['h1', 'h2', 'h3', 'h4']:
                # Save previous update if it has content
                if current_content_parts:
                    html_content = "".join(str(x) for x in current_content_parts).strip()
                    if html_content:
                        entry_updates.append((current_type, html_content))
                    current_content_parts = []
                current_type = element.get_text().strip()
            else:
                current_content_parts.append(element)
                
        # Append the final section
        if current_content_parts:
            html_content = "".join(str(x) for x in current_content_parts).strip()
            if html_content:
                entry_updates.append((current_type, html_content))
                
        # Format the updates and append to main list
        for sub_idx, (up_type, up_html) in enumerate(entry_updates):
            # Formulate a unique ID
            safe_date = date_str.lower().replace(",", "").replace(" ", "_")
            unique_id = f"{safe_date}_{sub_idx}"
            
            plain_text = clean_html_to_text(up_html)
            
            updates_list.append({
                'id': unique_id,
                'date': date_str,
                'iso_date': updated_iso,
                'type': up_type,
                'html': up_html,
                'text': plain_text,
                'link': entry_link
            })
            
    return updates_list

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    if force_refresh or not cache['data'] or (current_time - cache['last_fetched'] > CACHE_TIMEOUT):
        try:
            updates = parse_release_notes()
            cache['data'] = updates
            cache['last_fetched'] = current_time
            return jsonify({
                'status': 'success',
                'source': 'network',
                'last_updated': datetime.fromtimestamp(current_time).isoformat(),
                'count': len(updates),
                'updates': updates
            })
        except Exception as e:
            # If network fetch fails, fallback to cache if available
            if cache['data']:
                return jsonify({
                    'status': 'fallback_success',
                    'source': 'cache_fallback',
                    'error': str(e),
                    'last_updated': datetime.fromtimestamp(cache['last_fetched']).isoformat(),
                    'count': len(cache['data']),
                    'updates': cache['data']
                })
            else:
                return jsonify({
                    'status': 'error',
                    'message': 'Failed to fetch release notes from Google Cloud feed.',
                    'error': str(e)
                }), 500
    else:
        return jsonify({
            'status': 'success',
            'source': 'cache',
            'last_updated': datetime.fromtimestamp(cache['last_fetched']).isoformat(),
            'count': len(cache['data']),
            'updates': cache['data']
        })

if __name__ == '__main__':
    # Run the app locally on port 5000
    app.run(debug=True, host='127.0.0.1', port=5000)
