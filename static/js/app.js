// -------------------------------------------------------------
// BigQuery Release Notes Hub - Client-Side App Logic
// -------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    // App State
    let notes = [];
    let selectedNotes = new Set();
    let filterSearch = '';
    let filterTypes = new Set();
    let sortOrder = 'desc'; // 'desc' (newest first) or 'asc' (oldest first)
    
    // DOM Elements
    const refreshBtn = document.getElementById('refreshBtn');
    const refreshIcon = document.getElementById('refreshIcon');
    const lastUpdatedTime = document.getElementById('lastUpdatedTime');
    const searchInput = document.getElementById('searchInput');
    const typeFiltersContainer = document.getElementById('typeFilters');
    const clearFiltersBtn = document.getElementById('clearFiltersBtn');
    const sortDescBtn = document.getElementById('sortDescBtn');
    const sortAscBtn = document.getElementById('sortAscBtn');
    
    const timelineContainer = document.getElementById('timelineContainer');
    const skeletonLoader = document.getElementById('skeletonLoader');
    const errorBanner = document.getElementById('errorBanner');
    const errorMessage = document.getElementById('errorMessage');
    const retryFetchBtn = document.getElementById('retryFetchBtn');
    const emptyState = document.getElementById('emptyState');
    const resetFiltersEmptyBtn = document.getElementById('resetFiltersEmptyBtn');
    const resultsCount = document.getElementById('resultsCount');
    const viewTitle = document.getElementById('viewTitle');
    
    const selectAllBtn = document.getElementById('selectAllBtn');
    const clearSelectionBtn = document.getElementById('clearSelectionBtn');
    
    // Floating Selection Bar Elements
    const floatingSelectionBar = document.getElementById('floatingSelectionBar');
    const selectedCountBadge = document.getElementById('selectedCountBadge');
    const selectionText = document.getElementById('selectionText');
    const deselectAllFloatingBtn = document.getElementById('deselectAllFloatingBtn');
    const tweetSelectedBtn = document.getElementById('tweetSelectedBtn');
    
    // Modal Elements
    const tweetModal = document.getElementById('tweetModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const tweetTextArea = document.getElementById('tweetTextArea');
    const previewBadge = document.getElementById('previewBadge');
    const previewText = document.getElementById('previewText');
    const previewLink = document.getElementById('previewLink');
    const charCounter = document.getElementById('charCounter');
    const progressRing = document.getElementById('progressRing');
    const copyTweetBtn = document.getElementById('copyTweetBtn');
    const postTweetBtn = document.getElementById('postTweetBtn');
    
    // Toast Element
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');

    // Circular Progress Ring Settings
    const circleRadius = 12;
    const circleCircumference = 2 * Math.PI * circleRadius;
    progressRing.style.strokeDasharray = `${circleCircumference} ${circleCircumference}`;
    progressRing.style.strokeDashoffset = circleCircumference;

    // -------------------------------------------------------------
    // 1. Initial Load & Fetching
    // -------------------------------------------------------------
    
    async function loadNotes(forceRefresh = false) {
        showLoading(true);
        hideError();
        
        try {
            const url = `/api/notes${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.status === 'error') {
                throw new Error(data.message || 'Error occurred while loading notes.');
            }
            
            notes = data.updates || [];
            
            // Format and display the last updated timestamp
            if (data.last_updated) {
                const date = new Date(data.last_updated);
                lastUpdatedTime.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' (' + date.toLocaleDateString() + ')';
                const syncIndicator = document.getElementById('syncIndicator');
                if (data.source === 'cache_fallback') {
                    syncIndicator.className = 'sync-indicator pulse-orange';
                    lastUpdatedTime.textContent += ' (Cached Fallback)';
                } else {
                    syncIndicator.className = 'sync-indicator pulse-green';
                }
            }
            
            // Extract categories and render sidebar badges
            renderSidebarBadges();
            
            // Reset selection when data is reloaded
            clearSelection();
            
            // Render the items
            renderNotes();
            
        } catch (error) {
            console.error('Fetch error:', error);
            showError(error.message);
        } finally {
            showLoading(false);
        }
    }

    function showLoading(isLoading) {
        if (isLoading) {
            skeletonLoader.style.display = 'flex';
            timelineContainer.style.display = 'none';
            emptyState.style.display = 'none';
            refreshBtn.disabled = true;
            refreshIcon.classList.add('icon-spin');
        } else {
            skeletonLoader.style.display = 'none';
            timelineContainer.style.display = 'flex';
            refreshBtn.disabled = false;
            refreshIcon.classList.remove('icon-spin');
        }
    }

    function showError(msg) {
        errorBanner.style.display = 'flex';
        errorMessage.textContent = msg;
    }

    function hideError() {
        errorBanner.style.display = 'none';
    }

    // -------------------------------------------------------------
    // 2. Render Categories & Notes
    // -------------------------------------------------------------

    function getUniqueTypes() {
        const types = new Set();
        notes.forEach(note => {
            if (note.type) types.add(note.type);
        });
        return Array.from(types).sort();
    }

    function renderSidebarBadges() {
        const uniqueTypes = getUniqueTypes();
        
        // Clear except the "All" badge which is static, or just rebuild entirely
        let html = `
            <button class="filter-badge ${filterTypes.size === 0 ? 'active' : ''}" data-type="all">
                <span class="badge-dot"></span>
                <span>All Updates</span>
            </button>
        `;
        
        uniqueTypes.forEach(type => {
            const isActive = filterTypes.has(type);
            html += `
                <button class="filter-badge ${isActive ? 'active' : ''}" data-type="${type}">
                    <span class="badge-dot"></span>
                    <span>${type}s</span>
                </button>
            `;
        });
        
        typeFiltersContainer.innerHTML = html;
        
        // Add event listeners to newly created badges
        typeFiltersContainer.querySelectorAll('.filter-badge').forEach(badge => {
            badge.addEventListener('click', () => {
                const type = badge.dataset.type;
                if (type === 'all') {
                    filterTypes.clear();
                } else {
                    if (filterTypes.has(type)) {
                        filterTypes.delete(type);
                    } else {
                        filterTypes.add(type);
                    }
                }
                
                // Update active states in UI
                updateBadgeActiveStates();
                renderNotes();
            });
        });
    }

    function updateBadgeActiveStates() {
        const badges = typeFiltersContainer.querySelectorAll('.filter-badge');
        badges.forEach(badge => {
            const type = badge.dataset.type;
            if (type === 'all') {
                if (filterTypes.size === 0) {
                    badge.classList.add('active');
                } else {
                    badge.classList.remove('active');
                }
            } else {
                if (filterTypes.has(type)) {
                    badge.classList.add('active');
                } else {
                    badge.classList.remove('active');
                }
            }
        });
    }

    function renderNotes() {
        // 1. Filter notes
        let filteredNotes = notes.filter(note => {
            // Text Search filter (check title/date, type, and text content)
            const query = filterSearch.toLowerCase();
            const matchesSearch = !query || 
                note.date.toLowerCase().includes(query) || 
                note.type.toLowerCase().includes(query) || 
                note.text.toLowerCase().includes(query);
                
            // Category/Type filter
            const matchesType = filterTypes.size === 0 || filterTypes.has(note.type);
            
            return matchesSearch && matchesType;
        });
        
        // 2. Sort notes
        filteredNotes.sort((a, b) => {
            // Since we have an index built into the ID (e.g. date_index) or can parse dates,
            // we can sort. However, the order in the feed is already sorted newest first.
            // Let's find their relative index in the original notes list.
            const idxA = notes.findIndex(n => n.id === a.id);
            const idxB = notes.findIndex(n => n.id === b.id);
            
            return sortOrder === 'desc' ? idxA - idxB : idxB - idxA;
        });

        // Update counts
        resultsCount.textContent = `${filteredNotes.length} update${filteredNotes.length === 1 ? '' : 's'}`;
        
        // Title text adjustment
        if (filterTypes.size > 0) {
            viewTitle.textContent = Array.from(filterTypes).join(', ') + ' Updates';
        } else if (filterSearch) {
            viewTitle.textContent = 'Search Results';
        } else {
            viewTitle.textContent = 'All Release Notes';
        }

        // Show empty state if no results
        if (filteredNotes.length === 0) {
            timelineContainer.innerHTML = '';
            emptyState.style.display = 'flex';
            selectAllBtn.style.display = 'none';
            return;
        }
        
        emptyState.style.display = 'none';
        selectAllBtn.style.display = 'inline-flex';

        // Render Cards
        timelineContainer.innerHTML = filteredNotes.map(note => {
            const isSelected = selectedNotes.has(note.id);
            return `
                <article class="note-card ${isSelected ? 'selected' : ''}" data-id="${note.id}" data-category="${note.type}">
                    <div class="card-header">
                        <div class="card-meta">
                            <div class="card-checkbox-wrapper" data-action="checkbox">
                                <div class="custom-checkbox">
                                    <svg viewBox="0 0 24 24">
                                        <polyline points="20 6 9 17 4 12"></polyline>
                                    </svg>
                                </div>
                            </div>
                            <span class="card-date">${note.date}</span>
                            <span class="badge card-badge">${note.type}</span>
                        </div>
                        <div class="card-actions">
                            <button class="btn-card-tweet" data-action="tweet" title="Tweet this update">
                                <svg viewBox="0 0 24 24" class="btn-icon-twitter">
                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                </svg>
                            </button>
                            ${note.link ? `
                                <a href="${note.link}" target="_blank" class="card-link" title="Open official release notes" data-action="link">
                                    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                        <polyline points="15 3 21 3 21 9"></polyline>
                                        <line x1="10" y1="14" x2="21" y2="3"></line>
                                    </svg>
                                </a>
                            ` : ''}
                        </div>
                    </div>
                    <div class="card-content">
                        ${note.html}
                    </div>
                </article>
            `;
        }).join('');

        // Update select all button text
        const allFilteredSelected = filteredNotes.every(note => selectedNotes.has(note.id));
        selectAllBtn.textContent = allFilteredSelected ? 'Deselect all visible' : 'Select all visible';
        
        // Show/hide clear selection button in header
        clearSelectionBtn.style.display = selectedNotes.size > 0 ? 'inline-flex' : 'none';
        
        // Apply relative links corrections if any are present inside card contents
        timelineContainer.querySelectorAll('.card-content a').forEach(a => {
            const href = a.getAttribute('href');
            if (href && href.startsWith('/')) {
                a.setAttribute('href', 'https://cloud.google.com' + href);
            }
            // Ensure they open in a new tab
            a.setAttribute('target', '_blank');
            a.setAttribute('rel', 'noopener noreferrer');
        });
    }

    // -------------------------------------------------------------
    // 3. Selection Actions
    // -------------------------------------------------------------

    function toggleNoteSelection(id) {
        if (selectedNotes.has(id)) {
            selectedNotes.delete(id);
        } else {
            selectedNotes.add(id);
        }
        
        // Update DOM node class directly for instant feedback before full render
        const card = timelineContainer.querySelector(`[data-id="${id}"]`);
        if (card) {
            card.classList.toggle('selected');
        }
        
        updateFloatingBar();
        
        // Quick update of header button states without full re-render
        clearSelectionBtn.style.display = selectedNotes.size > 0 ? 'inline-flex' : 'none';
        
        // Recalculate select all button state
        const visibleCards = Array.from(timelineContainer.querySelectorAll('.note-card'));
        const allVisibleSelected = visibleCards.length > 0 && visibleCards.every(c => selectedNotes.has(c.dataset.id));
        selectAllBtn.textContent = allVisibleSelected ? 'Deselect all visible' : 'Select all visible';
    }

    function clearSelection() {
        selectedNotes.clear();
        
        // Remove active state classes in UI
        timelineContainer.querySelectorAll('.note-card.selected').forEach(c => {
            c.classList.remove('selected');
        });
        
        updateFloatingBar();
        clearSelectionBtn.style.display = 'none';
        
        const visibleCards = timelineContainer.querySelectorAll('.note-card');
        if (visibleCards.length > 0) {
            selectAllBtn.textContent = 'Select all visible';
        }
    }

    function selectAllVisible() {
        const visibleCards = Array.from(timelineContainer.querySelectorAll('.note-card'));
        if (visibleCards.length === 0) return;
        
        const allVisibleSelected = visibleCards.every(c => selectedNotes.has(c.dataset.id));
        
        visibleCards.forEach(card => {
            const id = card.dataset.id;
            if (allVisibleSelected) {
                selectedNotes.delete(id);
                card.classList.remove('selected');
            } else {
                selectedNotes.add(id);
                card.classList.add('selected');
            }
        });
        
        updateFloatingBar();
        clearSelectionBtn.style.display = selectedNotes.size > 0 ? 'inline-flex' : 'none';
        selectAllBtn.textContent = allVisibleSelected ? 'Select all visible' : 'Deselect all visible';
    }

    function updateFloatingBar() {
        const count = selectedNotes.size;
        selectedCountBadge.textContent = count;
        
        if (count > 0) {
            selectionText.textContent = `update${count === 1 ? '' : 's'} selected for sharing`;
            floatingSelectionBar.classList.add('active');
        } else {
            floatingSelectionBar.classList.remove('active');
        }
    }

    // -------------------------------------------------------------
    // 4. Timeline Event Handling (Delegation)
    // -------------------------------------------------------------

    timelineContainer.addEventListener('click', (e) => {
        const card = e.target.closest('.note-card');
        if (!card) return;
        
        const id = card.dataset.id;
        
        // 1. If clicked on a tweet button, trigger tweet compose directly
        const tweetBtn = e.target.closest('[data-action="tweet"]');
        if (tweetBtn) {
            e.stopPropagation();
            const noteObj = notes.find(n => n.id === id);
            if (noteObj) openTweetComposer([noteObj]);
            return;
        }
        
        // 2. If clicked on an external link inside the card or header, let the browser handle it
        const link = e.target.closest('a') || e.target.closest('[data-action="link"]');
        if (link) {
            e.stopPropagation();
            return;
        }
        
        // 3. Otherwise, toggle card selection (anywhere on card body or checkbox)
        toggleNoteSelection(id);
    });

    // -------------------------------------------------------------
    // 5. Tweet Composition & Character Budgeting
    // -------------------------------------------------------------

    function openTweetComposer(selectedUpdates) {
        if (!selectedUpdates || selectedUpdates.length === 0) return;
        
        let draftText = '';
        let primaryUpdate = selectedUpdates[0];
        
        if (selectedUpdates.length === 1) {
            // Compose for a single specific update (auto-truncated safely to fit)
            const up = primaryUpdate;
            const dateStr = up.date;
            const typeStr = up.type.toUpperCase();
            
            // Build fixed parts of the tweet
            const header = `📢 BigQuery Update (${dateStr}):\n[${typeStr}] `;
            const footer = up.link ? `\n\nDetails: ${up.link}` : '\n\n#BigQuery';
            
            // Text budget: total limit 280 characters
            const budget = 280 - header.length - footer.length;
            
            let preview = up.text;
            if (preview.length > budget) {
                // Subtract 3 characters for the ellipsis "..."
                preview = preview.slice(0, budget - 3).trim() + '...';
            }
            
            draftText = `${header}${preview}${footer}`;
            
            // Set up Modal preview block
            previewBadge.textContent = typeStr;
            previewBadge.className = `preview-badge badge`;
            
            // Find appropriate styling class
            const safeType = up.type;
            previewBadge.style.backgroundColor = `var(--badge-${getCategorySlug(safeType)}-bg)`;
            previewBadge.style.borderColor = `var(--badge-${getCategorySlug(safeType)}-border)`;
            previewBadge.style.color = `var(--badge-${getCategorySlug(safeType)}-text)`;
            
            previewText.textContent = up.text;
            previewLink.textContent = up.link ? new URL(up.link).hostname + '...' : 'docs.cloud.google.com';
            document.getElementById('tweetCardPreview').style.display = 'flex';
            
        } else {
            // Compose for multiple selected updates
            const dateStr = primaryUpdate.date; // use date of first item
            const header = `📢 BigQuery Updates (${dateStr}):\n`;
            const footer = `\n\nDocs: https://cloud.google.com/bigquery/docs/release-notes`;
            
            let itemsText = '';
            let budget = 280 - header.length - footer.length;
            
            // Compile list items
            for (let i = 0; i < selectedUpdates.length; i++) {
                const up = selectedUpdates[i];
                const itemLine = `• [${up.type}] ${up.text}\n`;
                
                if (itemsText.length + itemLine.length > budget) {
                    // Check if we can fit a summary line
                    const remainingLinesCount = selectedUpdates.length - i;
                    const summaryLine = `• ...and ${remainingLinesCount} more update${remainingLinesCount > 1 ? 's' : ''}.\n`;
                    
                    if (itemsText.length + summaryLine.length <= budget) {
                        itemsText += summaryLine;
                    } else {
                        // Hard truncate previous items if summary doesn't fit
                        itemsText = itemsText.slice(0, budget - 4) + '...\n';
                    }
                    break;
                }
                itemsText += itemLine;
            }
            
            draftText = `${header}${itemsText.trim()}${footer}`;
            
            // Hide specific single card preview in modal
            document.getElementById('tweetCardPreview').style.display = 'none';
        }
        
        // Populate modal text area and update character counts
        tweetTextArea.value = draftText;
        updateCharCount();
        
        // Show modal
        tweetModal.classList.add('active');
        tweetTextArea.focus();
        // Place cursor at the start or end
        tweetTextArea.setSelectionRange(draftText.length, draftText.length);
    }

    function getCategorySlug(type) {
        if (type === 'Feature') return 'feat';
        if (type === 'Breaking') return 'break';
        if (type === 'Issue') return 'issue';
        if (type === 'Announcement') return 'ann';
        if (type === 'Change') return 'change';
        return 'def';
    }

    function updateCharCount() {
        const text = tweetTextArea.value;
        const length = text.length;
        const remaining = 280 - length;
        
        charCounter.textContent = remaining;
        
        // Progress Circular Ring Animation
        const percent = Math.min(length / 280, 1);
        const strokeOffset = circleCircumference - (percent * circleCircumference);
        progressRing.style.strokeDashoffset = strokeOffset;
        
        // Colors & validations based on counts
        if (remaining < 0) {
            charCounter.classList.add('warning');
            progressRing.style.stroke = '#ef4444'; // Red
            postTweetBtn.disabled = true;
        } else if (remaining <= 20) {
            charCounter.classList.add('warning');
            progressRing.style.stroke = '#f59e0b'; // Amber warning
            postTweetBtn.disabled = false;
        } else {
            charCounter.classList.remove('warning');
            progressRing.style.stroke = '#1d9bf0'; // Twitter Blue
            postTweetBtn.disabled = false;
        }
        
        // If empty, disable posting
        if (length === 0) {
            postTweetBtn.disabled = true;
        }
    }

    // -------------------------------------------------------------
    // 6. Sidebar Search / Reset / Sort Event Listeners
    // -------------------------------------------------------------

    // Real-time search with input event
    searchInput.addEventListener('input', (e) => {
        filterSearch = e.target.value;
        renderNotes();
    });

    clearFiltersBtn.addEventListener('click', () => {
        resetAllFilters();
    });

    resetFiltersEmptyBtn.addEventListener('click', () => {
        resetAllFilters();
    });

    function resetAllFilters() {
        searchInput.value = '';
        filterSearch = '';
        filterTypes.clear();
        updateBadgeActiveStates();
        renderNotes();
    }

    // Sort order handlers
    sortDescBtn.addEventListener('click', () => {
        if (sortOrder !== 'desc') {
            sortOrder = 'desc';
            sortDescBtn.classList.add('active');
            sortAscBtn.classList.remove('active');
            renderNotes();
        }
    });

    sortAscBtn.addEventListener('click', () => {
        if (sortOrder !== 'asc') {
            sortOrder = 'asc';
            sortAscBtn.classList.add('active');
            sortDescBtn.classList.remove('active');
            renderNotes();
        }
    });

    // Header multi-select actions
    selectAllBtn.addEventListener('click', () => {
        selectAllVisible();
    });

    clearSelectionBtn.addEventListener('click', () => {
        clearSelection();
    });

    // Floating selection bar action
    deselectAllFloatingBtn.addEventListener('click', () => {
        clearSelection();
    });

    tweetSelectedBtn.addEventListener('click', () => {
        // Collect selected note objects in chronological order (or order they appear in DOM)
        const selectedList = [];
        notes.forEach(note => {
            if (selectedNotes.has(note.id)) {
                selectedList.push(note);
            }
        });
        openTweetComposer(selectedList);
    });

    // -------------------------------------------------------------
    // 7. Modal Events (Close, Copy, Tweet Actions)
    // -------------------------------------------------------------

    function closeModal() {
        tweetModal.classList.remove('active');
    }

    closeModalBtn.addEventListener('click', closeModal);
    
    // Close modal on background click
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeModal();
        }
    });

    // Close modal on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.classList.contains('active')) {
            closeModal();
        }
    });

    tweetTextArea.addEventListener('input', updateCharCount);

    // Copy draft text to clipboard
    copyTweetBtn.addEventListener('click', async () => {
        const text = tweetTextArea.value;
        try {
            await navigator.clipboard.writeText(text);
            showToast('Copied tweet draft to clipboard!');
        } catch (err) {
            console.error('Clipboard copy error:', err);
            // Fallback for older browsers
            tweetTextArea.select();
            document.execCommand('copy');
            showToast('Copied tweet draft to clipboard!');
        }
    });

    // Post to Twitter/X intent
    postTweetBtn.addEventListener('click', () => {
        const text = tweetTextArea.value;
        const encodedText = encodeURIComponent(text);
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
        
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        closeModal();
    });

    function showToast(message) {
        toastMessage.textContent = message;
        toast.classList.add('active');
        setTimeout(() => {
            toast.classList.remove('active');
        }, 2500);
    }

    // Refresh action trigger
    refreshBtn.addEventListener('click', () => {
        loadNotes(true);
    });

    retryFetchBtn.addEventListener('click', () => {
        loadNotes(true);
    });

    // -------------------------------------------------------------
    // 8. Bootstrap App
    // -------------------------------------------------------------
    loadNotes();
});
