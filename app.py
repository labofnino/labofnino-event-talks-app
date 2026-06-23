import time
import logging
from flask import Flask, jsonify, render_template, request
import feedparser
import requests

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "data": None,
    "last_fetched": 0,
    "ttl": 300 # 5 minutes cache TTL
}

def parse_release_notes():
    """Fetches and parses the release notes RSS feed."""
    logger.info("Fetching fresh release notes from feed...")
    try:
        # Use requests to fetch with a timeout, then parse the content string
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
        
        feed = feedparser.parse(response.content)
        
        if feed.bozo:
            logger.warning("Feedparser flagged parser errors (bozo exception), but we will attempt to proceed.")
            
        entries = []
        for entry in feed.entries:
            # Extract basic fields
            title = entry.get("title", "Unknown Date")
            link = entry.get("link", "")
            updated = entry.get("updated") or entry.get("published", "")
            
            # Content: feedparser usually puts HTML in summary or content
            content_html = entry.get("summary", "")
            if not content_html and "content" in entry:
                content_html = entry.content[0].value
                
            entries.append({
                "id": entry.get("id", link),
                "title": title,
                "link": link,
                "updated": updated,
                "content": content_html
            })
            
        return {
            "title": feed.feed.get("title", "BigQuery Release Notes"),
            "link": feed.feed.get("link", "https://cloud.google.com/bigquery/docs/release-notes"),
            "entries": entries,
            "success": True
        }
    except Exception as e:
        logger.error(f"Error fetching/parsing feed: {str(e)}")
        return {
            "success": False,
            "error": str(e),
            "entries": []
        }

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/release-notes")
def get_release_notes():
    force_refresh = request.args.get("force_refresh", "").lower() == "true"
    current_time = time.time()
    
    # Check if cache is valid and we are not forcing refresh
    if not force_refresh and cache["data"] and (current_time - cache["last_fetched"] < cache["ttl"]):
        logger.info("Serving release notes from cache...")
        return jsonify(cache["data"])
        
    # Otherwise fetch fresh data
    data = parse_release_notes()
    if data["success"]:
        cache["data"] = data
        cache["last_fetched"] = current_time
        return jsonify(data)
    else:
        # If fetch fails but we have stale cache, return cached data with a warning
        if cache["data"]:
            logger.warning("Fetch failed, serving stale cache data.")
            stale_data = dict(cache["data"])
            stale_data["warning"] = "Could not fetch fresh data. Displaying cached notes."
            return jsonify(stale_data)
        
        return jsonify({
            "success": False,
            "error": f"Failed to retrieve release notes: {data.get('error')}"
        }), 500

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=True)
