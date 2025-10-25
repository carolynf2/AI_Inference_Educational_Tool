// Drag-and-Drop Engine for Logic Puzzle Solver

class DragDropEngine {
    constructor() {
        this.draggedElement = null;
        this.draggedClone = null;
        this.dropZones = [];
        this.currentDropZone = null;
        this.guidanceLevel = 'beginner'; // beginner, intermediate, expert
        this.enabledDropZones = [];
        this.onDropCallback = null;
        this.onDragStartCallback = null;
        this.onDragEndCallback = null;
        this.touchStartPos = { x: 0, y: 0 };
    }

    // Initialize drag-and-drop for all draggable elements
    init() {
        this.initializeDraggables();
        this.initializeDropZones();
        this.setupKeyboardNavigation();
    }

    // Set guidance level
    setGuidanceLevel(level) {
        this.guidanceLevel = level;
        console.log(`Guidance level set to: ${level}`);
    }

    // Register callbacks
    onDrop(callback) {
        this.onDropCallback = callback;
    }

    onDragStart(callback) {
        this.onDragStartCallback = callback;
    }

    onDragEnd(callback) {
        this.onDragEndCallback = callback;
    }

    // Initialize draggable elements
    initializeDraggables() {
        const draggables = document.querySelectorAll('.draggable, .clause-card, .literal-chip');

        draggables.forEach(element => {
            // Mouse events
            element.setAttribute('draggable', 'true');
            element.addEventListener('dragstart', (e) => this.handleDragStart(e));
            element.addEventListener('dragend', (e) => this.handleDragEnd(e));

            // Touch events
            element.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
            element.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
            element.addEventListener('touchend', (e) => this.handleTouchEnd(e));

            // Keyboard accessibility
            element.setAttribute('tabindex', '0');
            element.addEventListener('keydown', (e) => this.handleKeyDown(e));
        });
    }

    // Initialize drop zones
    initializeDropZones() {
        const zones = document.querySelectorAll('.drop-zone');

        zones.forEach(zone => {
            this.dropZones.push(zone);

            zone.addEventListener('dragover', (e) => this.handleDragOver(e));
            zone.addEventListener('dragleave', (e) => this.handleDragLeave(e));
            zone.addEventListener('drop', (e) => this.handleDrop(e));

            // Update empty state
            this.updateDropZoneEmptyState(zone);
        });
    }

    // Handle drag start
    handleDragStart(e) {
        this.draggedElement = e.target;

        // Add dragging class
        e.target.classList.add('being-dragged');

        // Set data transfer
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', e.target.innerHTML);
        e.dataTransfer.setData('clauseId', e.target.dataset.clauseId || '');
        e.dataTransfer.setData('clauseType', e.target.dataset.clauseType || '');

        // Callback
        if (this.onDragStartCallback) {
            this.onDragStartCallback(e.target);
        }

        // Guidance: highlight valid drop zones
        if (this.guidanceLevel === 'beginner') {
            this.highlightValidDropZones(e.target);
        }

        // Announce for screen readers
        this.announce(`Started dragging ${e.target.textContent || 'clause'}`);
    }

    // Handle drag end
    handleDragEnd(e) {
        e.target.classList.remove('being-dragged');
        this.clearHighlights();
        this.draggedElement = null;

        // Callback
        if (this.onDragEndCallback) {
            this.onDragEndCallback(e.target);
        }
    }

    // Handle drag over drop zone
    handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';

        const dropZone = e.currentTarget;

        // Check if drop is valid
        const isValid = this.isValidDrop(this.draggedElement, dropZone);

        if (isValid) {
            dropZone.classList.add('drag-over');
            if (this.guidanceLevel === 'beginner') {
                dropZone.classList.add('valid-target');
            }
        } else {
            if (this.guidanceLevel === 'beginner') {
                // Prevent invalid drops in beginner mode
                e.dataTransfer.dropEffect = 'none';
            } else {
                dropZone.classList.add('drag-over');
            }
        }

        this.currentDropZone = dropZone;
    }

    // Handle drag leave
    handleDragLeave(e) {
        const dropZone = e.currentTarget;
        dropZone.classList.remove('drag-over', 'valid-target');
    }

    // Handle drop
    handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();

        const dropZone = e.currentTarget;
        dropZone.classList.remove('drag-over', 'valid-target', 'invalid-target');

        const isValid = this.isValidDrop(this.draggedElement, dropZone);

        if (!isValid && this.guidanceLevel === 'beginner') {
            // Reject drop in beginner mode
            this.showInvalidDropFeedback(dropZone);
            return;
        }

        // Clone the dragged element (don't remove from palette)
        const clone = this.draggedElement.cloneNode(true);
        clone.classList.remove('being-dragged');

        // Re-initialize draggable for the clone
        this.makeDraggable(clone);

        // Add to drop zone
        dropZone.appendChild(clone);
        this.updateDropZoneEmptyState(dropZone);

        // Callback with drop information
        if (this.onDropCallback) {
            this.onDropCallback({
                element: clone,
                originalElement: this.draggedElement,
                dropZone: dropZone,
                isValid: isValid
            });
        }

        // Show feedback
        if (isValid) {
            this.showSuccessFeedback(dropZone);
        } else {
            this.showInvalidDropFeedback(dropZone);
        }

        // Announce for screen readers
        this.announce(`Dropped into ${dropZone.dataset.zoneName || 'drop zone'}`);

        this.clearHighlights();
    }

    // Touch handling
    handleTouchStart(e) {
        this.draggedElement = e.target;
        this.touchStartPos = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY
        };

        // Create visual clone for dragging
        this.draggedClone = e.target.cloneNode(true);
        this.draggedClone.style.position = 'fixed';
        this.draggedClone.style.pointerEvents = 'none';
        this.draggedClone.style.zIndex = '10000';
        this.draggedClone.style.opacity = '0.8';
        this.draggedClone.classList.add('being-dragged');
        document.body.appendChild(this.draggedClone);

        e.target.classList.add('dragging');

        if (this.guidanceLevel === 'beginner') {
            this.highlightValidDropZones(e.target);
        }

        if (this.onDragStartCallback) {
            this.onDragStartCallback(e.target);
        }
    }

    handleTouchMove(e) {
        e.preventDefault();

        if (!this.draggedClone) return;

        const touch = e.touches[0];

        // Move clone with finger
        this.draggedClone.style.left = (touch.clientX - 50) + 'px';
        this.draggedClone.style.top = (touch.clientY - 25) + 'px';

        // Check which drop zone we're over
        const elementUnderTouch = document.elementFromPoint(touch.clientX, touch.clientY);
        const dropZone = elementUnderTouch?.closest('.drop-zone');

        // Update drop zone highlights
        this.dropZones.forEach(zone => {
            zone.classList.remove('drag-over', 'valid-target');
        });

        if (dropZone) {
            const isValid = this.isValidDrop(this.draggedElement, dropZone);
            dropZone.classList.add('drag-over');
            if (isValid && this.guidanceLevel === 'beginner') {
                dropZone.classList.add('valid-target');
            }
            this.currentDropZone = dropZone;
        }
    }

    handleTouchEnd(e) {
        if (!this.draggedElement) return;

        this.draggedElement.classList.remove('dragging');

        // Remove clone
        if (this.draggedClone) {
            document.body.removeChild(this.draggedClone);
            this.draggedClone = null;
        }

        // Perform drop if over drop zone
        if (this.currentDropZone) {
            const isValid = this.isValidDrop(this.draggedElement, this.currentDropZone);

            if (isValid || this.guidanceLevel !== 'beginner') {
                const clone = this.draggedElement.cloneNode(true);
                clone.classList.remove('dragging');
                this.makeDraggable(clone);
                this.currentDropZone.appendChild(clone);
                this.updateDropZoneEmptyState(this.currentDropZone);

                if (this.onDropCallback) {
                    this.onDropCallback({
                        element: clone,
                        originalElement: this.draggedElement,
                        dropZone: this.currentDropZone,
                        isValid: isValid
                    });
                }

                if (isValid) {
                    this.showSuccessFeedback(this.currentDropZone);
                } else {
                    this.showInvalidDropFeedback(this.currentDropZone);
                }
            } else {
                this.showInvalidDropFeedback(this.currentDropZone);
            }
        }

        this.clearHighlights();
        this.draggedElement = null;
        this.currentDropZone = null;

        if (this.onDragEndCallback) {
            this.onDragEndCallback(e.target);
        }
    }

    // Make element draggable
    makeDraggable(element) {
        element.setAttribute('draggable', 'true');
        element.addEventListener('dragstart', (e) => this.handleDragStart(e));
        element.addEventListener('dragend', (e) => this.handleDragEnd(e));
        element.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
        element.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
        element.addEventListener('touchend', (e) => this.handleTouchEnd(e));
        element.setAttribute('tabindex', '0');
        element.addEventListener('keydown', (e) => this.handleKeyDown(e));
    }

    // Check if drop is valid
    isValidDrop(element, dropZone) {
        if (!element || !dropZone) return false;

        // Custom validation can be added here
        const zoneType = dropZone.dataset.zoneType;
        const elementType = element.dataset.clauseType;

        // Combine area needs exactly 2 clauses
        if (zoneType === 'combine') {
            const existingClauses = dropZone.querySelectorAll('.clause-card').length;
            if (existingClauses >= 2) return false;
        }

        // Additional validation logic can be added
        return true;
    }

    // Highlight valid drop zones
    highlightValidDropZones(element) {
        this.dropZones.forEach(zone => {
            if (this.isValidDrop(element, zone)) {
                zone.classList.add('valid-target');
            }
        });
    }

    // Clear all highlights
    clearHighlights() {
        this.dropZones.forEach(zone => {
            zone.classList.remove('drag-over', 'valid-target', 'invalid-target');
        });
    }

    // Show success feedback
    showSuccessFeedback(dropZone) {
        dropZone.classList.add('valid-target');
        setTimeout(() => {
            dropZone.classList.remove('valid-target');
        }, 1000);
    }

    // Show invalid drop feedback
    showInvalidDropFeedback(dropZone) {
        dropZone.classList.add('invalid-target');
        setTimeout(() => {
            dropZone.classList.remove('invalid-target');
        }, 500);

        if (this.guidanceLevel === 'intermediate' || this.guidanceLevel === 'beginner') {
            this.showHint(dropZone, "These clauses cannot be resolved together.");
        }
    }

    // Update drop zone empty state
    updateDropZoneEmptyState(zone) {
        const hasChildren = zone.querySelectorAll('.clause-card, .literal-chip').length > 0;
        if (hasChildren) {
            zone.classList.remove('empty');
        } else {
            zone.classList.add('empty');
        }
    }

    // Show hint
    showHint(element, message, duration = 3000) {
        const hint = document.createElement('div');
        hint.className = 'guidance-hint';
        hint.textContent = message;

        const rect = element.getBoundingClientRect();
        hint.style.position = 'fixed';
        hint.style.left = (rect.left + rect.width / 2) + 'px';
        hint.style.top = (rect.top - 60) + 'px';
        hint.style.transform = 'translateX(-50%)';

        document.body.appendChild(hint);

        setTimeout(() => {
            hint.remove();
        }, duration);

        // Announce for screen readers
        this.announce(message);
    }

    // Keyboard navigation
    setupKeyboardNavigation() {
        document.addEventListener('keydown', (e) => {
            // ESC to cancel drag
            if (e.key === 'Escape' && this.draggedElement) {
                this.handleDragEnd({ target: this.draggedElement });
            }
        });
    }

    handleKeyDown(e) {
        const element = e.target;

        // Space or Enter to pick up/drop
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();

            if (!this.draggedElement) {
                // Pick up
                this.draggedElement = element;
                element.classList.add('keyboard-focus', 'being-dragged');
                this.announce('Picked up ' + (element.textContent || 'clause'));

                if (this.guidanceLevel === 'beginner') {
                    this.highlightValidDropZones(element);
                }

                // Focus first drop zone
                const firstDropZone = this.dropZones[0];
                if (firstDropZone) {
                    firstDropZone.setAttribute('tabindex', '0');
                    firstDropZone.focus();
                }
            } else if (element.classList.contains('drop-zone')) {
                // Drop
                const isValid = this.isValidDrop(this.draggedElement, element);

                if (isValid || this.guidanceLevel !== 'beginner') {
                    const clone = this.draggedElement.cloneNode(true);
                    clone.classList.remove('keyboard-focus', 'being-dragged');
                    this.makeDraggable(clone);
                    element.appendChild(clone);
                    this.updateDropZoneEmptyState(element);

                    if (this.onDropCallback) {
                        this.onDropCallback({
                            element: clone,
                            originalElement: this.draggedElement,
                            dropZone: element,
                            isValid: isValid
                        });
                    }

                    this.announce('Dropped into ' + (element.dataset.zoneName || 'drop zone'));
                } else {
                    this.announce('Invalid drop location');
                    this.showInvalidDropFeedback(element);
                }

                this.draggedElement.classList.remove('keyboard-focus', 'being-dragged');
                this.draggedElement = null;
                this.clearHighlights();
            }
        }

        // Arrow keys to navigate between drop zones
        if (this.draggedElement && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' ||
            e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            e.preventDefault();

            const currentIndex = this.dropZones.indexOf(document.activeElement);
            let nextIndex;

            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                nextIndex = (currentIndex + 1) % this.dropZones.length;
            } else {
                nextIndex = (currentIndex - 1 + this.dropZones.length) % this.dropZones.length;
            }

            this.dropZones[nextIndex].focus();
            this.announce('Focused on ' + (this.dropZones[nextIndex].dataset.zoneName || 'drop zone'));
        }
    }

    // Screen reader announcements
    announce(message) {
        const announcement = document.getElementById('aria-announcements');
        if (announcement) {
            announcement.textContent = message;
        }
    }

    // Remove element from drop zone
    removeFromDropZone(element) {
        const dropZone = element.closest('.drop-zone');
        element.remove();
        if (dropZone) {
            this.updateDropZoneEmptyState(dropZone);
        }
    }

    // Clear drop zone
    clearDropZone(dropZone) {
        while (dropZone.firstChild) {
            dropZone.removeChild(dropZone.firstChild);
        }
        this.updateDropZoneEmptyState(dropZone);
    }

    // Get all clauses in a drop zone
    getClausesInZone(dropZone) {
        return Array.from(dropZone.querySelectorAll('.clause-card'));
    }

    // Refresh draggables
    refresh() {
        this.initializeDraggables();
        this.initializeDropZones();
    }
}

// Export for use in HTML files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DragDropEngine;
}
