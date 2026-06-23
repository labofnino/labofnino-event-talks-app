document.addEventListener("DOMContentLoaded", () => {
    // DOM Elements
    const btnRefresh = document.getElementById("btn-refresh-feed");
    const refreshSvg = document.getElementById("refresh-svg");
    const statusText = document.getElementById("status-text");
    const loadingState = document.getElementById("loading-state");
    const errorState = document.getElementById("error-state");
    const errorMessage = document.getElementById("error-message");
    const timelineContainer = document.getElementById("timeline-container");
    const feedEntriesList = document.getElementById("feed-entries-list");
    const btnRetryLoad = document.getElementById("btn-retry-load");
    
    // Composer DOM Elements
    const tweetTextarea = document.getElementById("tweet-textarea");
    const btnClearComposer = document.getElementById("btn-clear-composer");
    const selectionIndicator = document.getElementById("selection-indicator");
    const selectionCountText = document.getElementById("selection-count-text");
    const charCount = document.getElementById("char-count");
    const charProgressCircle = document.getElementById("char-progress-circle");
    const btnTweetNow = document.getElementById("btn-tweet-now");
    const includeUrlCheckbox = document.getElementById("include-url-checkbox");
    const includeHashtagsCheckbox = document.getElementById("include-hashtags-checkbox");

    // State Variables
    let releaseNotesData = null;
    let selectedItems = []; // Array of { text: string, link: string, element: HTMLElement }
    let lastFetchedTime = null;

    // SVG Circular Progress Constants
    const CIRCLE_RADIUS = 10;
    const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;
    charProgressCircle.style.strokeDasharray = `${CIRCLE_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`;
    charProgressCircle.style.strokeDashoffset = CIRCLE_CIRCUMFERENCE;

    // Initialize application
    fetchFeedData(false);

    // Event Listeners
    btnRefresh.addEventListener("click", () => fetchFeedData(true));
    btnRetryLoad.addEventListener("click", () => fetchFeedData(true));
    btnClearComposer.addEventListener("click", clearSelection);
    btnTweetNow.addEventListener("click", openTwitterIntent);
    
    tweetTextarea.addEventListener("input", () => {
        // Manually typed text overrides automated syncing until selection changes or is cleared
        updateCharCount();
    });

    includeUrlCheckbox.addEventListener("change", buildTweetText);
    includeHashtagsCheckbox.addEventListener("change", buildTweetText);

    // Fetch feed data from server
    async function fetchFeedData(forceRefresh = false) {
        setLoading(true);
        const url = `/api/release-notes${forceRefresh ? '?force_refresh=true' : ''}`;
        
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Server returned status: ${response.status}`);
            }
            const data = await response.json();
            
            if (data.success === false) {
                throw new Error(data.error || "Failed to load release notes.");
            }
            
            releaseNotesData = data;
            lastFetchedTime = new Date();
            renderFeed(data);
            setLoading(false);
            updateStatusText();
        } catch (error) {
            console.error("Error fetching release notes:", error);
            errorMessage.textContent = error.message;
            setLoading(false);
            showError(true);
        }
    }

    function setLoading(isLoading) {
        if (isLoading) {
            loadingState.classList.remove("hidden");
            errorState.classList.add("hidden");
            timelineContainer.classList.add("hidden");
            refreshSvg.classList.add("spinning");
            btnRefresh.disabled = true;
        } else {
            loadingState.classList.add("hidden");
            refreshSvg.classList.remove("spinning");
            btnRefresh.disabled = false;
        }
    }

    function showError(isError) {
        if (isError) {
            errorState.classList.remove("hidden");
            timelineContainer.classList.add("hidden");
            loadingState.classList.add("hidden");
        } else {
            errorState.classList.add("hidden");
        }
    }

    function updateStatusText() {
        if (!lastFetchedTime) return;
        const pad = (num) => String(num).padStart(2, '0');
        const timeStr = `${pad(lastFetchedTime.getHours())}:${pad(lastFetchedTime.getMinutes())}:${pad(lastFetchedTime.getSeconds())}`;
        statusText.textContent = `Last synced: ${timeStr}`;
    }

    // Render feed to the DOM
    function renderFeed(data) {
        feedEntriesList.innerHTML = "";
        
        if (!data.entries || data.entries.length === 0) {
            feedEntriesList.innerHTML = '<div class="no-data">No release notes available at this time.</div>';
            showError(false);
            timelineContainer.classList.remove("hidden");
            return;
        }
        
        data.entries.forEach((entry, entryIndex) => {
            const card = document.createElement("div");
            card.className = "release-card";
            
            // Format Header
            const header = document.createElement("div");
            header.className = "release-card-header";
            
            const dateSpan = document.createElement("span");
            dateSpan.className = "release-date";
            dateSpan.textContent = entry.title; // e.g., "June 23, 2026"
            
            const sourceLink = document.createElement("a");
            sourceLink.className = "btn-open-source";
            sourceLink.href = entry.link;
            sourceLink.target = "_blank";
            sourceLink.rel = "noopener noreferrer";
            sourceLink.innerHTML = `
                <span>View Source</span>
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>
                </svg>
            `;
            
            header.appendChild(dateSpan);
            header.appendChild(sourceLink);
            card.appendChild(header);
            
            // Format Body
            const body = document.createElement("div");
            body.className = "release-card-body";
            body.innerHTML = entry.content;
            
            // Decorate H3 headings as custom styled badges
            const h3Elements = body.querySelectorAll("h3");
            h3Elements.forEach(h3 => {
                const text = h3.textContent.trim().toLowerCase();
                if (text === "feature") {
                    h3.className = "change-type-feature";
                } else if (text === "changed") {
                    h3.className = "change-type-changed";
                } else if (text === "deprecated") {
                    h3.className = "change-type-deprecated";
                } else if (text === "removed") {
                    h3.className = "change-type-removed";
                }
            });
            
            card.appendChild(body);
            feedEntriesList.appendChild(card);
            
            // Enhance elements within card body to make them selectable
            enhanceSelectableItems(body, entry.link);
        });
        
        showError(false);
        timelineContainer.classList.remove("hidden");
        
        // Re-apply selected state to any items that were previously selected (if they still exist)
        restoreSelectionStates();
    }

    // Identify paragraph and list items and bind events to select them
    function enhanceSelectableItems(bodyElement, sourceLink) {
        // We select direct paragraphs and list items.
        // We want to avoid making nested lists double-selectable, or styling empty spacer elements.
        
        const candidateItems = bodyElement.querySelectorAll("p, li");
        
        candidateItems.forEach(item => {
            // Filter criteria:
            // 1. Must have substantial text content.
            // 2. Must not be empty.
            // 3. For 'p', must not be nested inside an 'li' (sometimes Google formats nested p tags inside li).
            if (item.textContent.trim().length < 5) return;
            if (item.tagName.toLowerCase() === "p" && item.closest("li")) return;
            
            item.classList.add("selectable-item");
            
            // Click handler to toggle selection
            item.addEventListener("click", (e) => {
                // If user highlights text manually, let them copy it, but a simple click selects the block.
                const selection = window.getSelection().toString();
                if (selection.length > 0) return; // Ignore clicks that are part of text selection drag
                
                e.stopPropagation();
                toggleItemSelection(item, sourceLink);
            });
        });
    }

    // Toggle selection of a specific text block
    function toggleItemSelection(element, sourceLink) {
        const index = selectedItems.findIndex(item => item.element === element);
        
        if (index > -1) {
            // Remove selection
            selectedItems.splice(index, 1);
            element.classList.remove("selected");
        } else {
            // Clean the text slightly (remove trailing whitespace/newlines, collapse double spaces)
            let cleanedText = element.textContent.trim()
                .replace(/\s+/g, ' ');
                
            // Add selection
            selectedItems.push({
                text: cleanedText,
                link: sourceLink,
                element: element
            });
            element.classList.add("selected");
        }
        
        updateSelectionUI();
        buildTweetText();
    }

    // Reconstruct the Tweet message based on currently selected items
    function buildTweetText() {
        if (selectedItems.length === 0) {
            tweetTextarea.value = "";
            updateCharCount();
            return;
        }
        
        // Combine text of selected items
        let combinedText = selectedItems.map(item => item.text).join("\n\n");
        
        // Check character length limits. If too long, truncate clean text.
        let tweetDraft = combinedText;
        
        // Append URL if enabled
        let urlString = "";
        if (includeUrlCheckbox.checked) {
            // Use the link of the first selected item, or fallback
            const itemUrl = selectedItems[0]?.link || "https://cloud.google.com/bigquery/docs/release-notes";
            urlString = `\n\nNotes: ${itemUrl}`;
        }
        
        // Append Hashtags if enabled
        let hashtagString = "";
        if (includeHashtagsCheckbox.checked) {
            hashtagString = `\n\n#BigQuery #GoogleCloud`;
        }
        
        // Let's combine them
        let fullTweet = tweetDraft + urlString + hashtagString;
        
        // If the entire tweet exceeds 280 characters, let's warn the user but let them edit it.
        // We set the value in the text area
        tweetTextarea.value = fullTweet;
        updateCharCount();
    }

    // Update character counters and progress ring
    function updateCharCount() {
        const text = tweetTextarea.value;
        const length = text.length;
        
        charCount.textContent = length;
        
        // Update styling based on length limits
        const charWrapper = document.querySelector(".char-count-wrapper");
        if (length === 0) {
            btnTweetNow.disabled = true;
            charWrapper.classList.remove("warning", "danger");
        } else if (length <= 250) {
            btnTweetNow.disabled = false;
            charWrapper.classList.remove("warning", "danger");
        } else if (length <= 280) {
            btnTweetNow.disabled = false;
            charWrapper.classList.add("warning");
            charWrapper.classList.remove("danger");
        } else {
            btnTweetNow.disabled = true; // Disable if too long
            charWrapper.classList.remove("warning");
            charWrapper.classList.add("danger");
        }
        
        // Update Circular Progress Ring
        const percentage = Math.min(length / 280, 1);
        const offset = CIRCLE_CIRCUMFERENCE - (percentage * CIRCLE_CIRCUMFERENCE);
        charProgressCircle.style.strokeDashoffset = offset;
        
        // Dynamic ring colors
        if (length > 280) {
            charProgressCircle.style.stroke = "var(--error)";
        } else if (length > 250) {
            charProgressCircle.style.stroke = "var(--warning)";
        } else {
            charProgressCircle.style.stroke = "var(--accent-primary)";
        }
    }

    // Update sidebar selection indicators
    function updateSelectionUI() {
        const count = selectedItems.length;
        if (count > 0) {
            selectionIndicator.classList.add("active");
            selectionCountText.textContent = `${count} block${count > 1 ? 's' : ''} selected`;
        } else {
            selectionIndicator.classList.remove("active");
            selectionCountText.textContent = "No items selected";
        }
    }

    // Deselect everything
    function clearSelection() {
        selectedItems.forEach(item => {
            if (item.element) {
                item.element.classList.remove("selected");
            }
        });
        selectedItems = [];
        updateSelectionUI();
        buildTweetText();
    }

    // Restore visual highlight state on feed reload
    function restoreSelectionStates() {
        if (selectedItems.length === 0) return;
        
        // Match existing selections using text comparison
        const allSelectable = document.querySelectorAll(".selectable-item");
        
        selectedItems.forEach(savedItem => {
            for (let el of allSelectable) {
                if (el.textContent.trim().replace(/\s+/g, ' ') === savedItem.text) {
                    el.classList.add("selected");
                    savedItem.element = el; // Re-bind element reference
                    break;
                }
            }
        });
        
        updateSelectionUI();
    }

    // Open Twitter Web Intent
    function openTwitterIntent() {
        const text = tweetTextarea.value;
        if (!text) return;
        
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, "_blank", "width=600,height=400,resizable=yes");
    }
});
