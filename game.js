document.addEventListener("DOMContentLoaded", () => {
    const arena = document.getElementById("game-arena");
    const btnOpenClose = document.getElementById("btn-open-close");
    const btnStart = document.getElementById("btn-start");
    const btnEject = document.getElementById("btn-eject");
    const dvdSlot = document.getElementById("dvd-slot");
    const slotStatus = document.getElementById("slot-status");
    const monitorPlaceholder = document.getElementById("monitor-placeholder");
    const statusMessage = document.getElementById("status-message");
    const hobbyIframe = document.getElementById("hobby-iframe");

    // Game Constants & Real-World Gravity (9.81 m/s^2 scaled to pixels)
    const GRAVITY_MS2 = 9.81;
    const PIXELS_PER_METER = 100; // 1 meter = 100px -> 981 px/s^2
    const GRAVITY = GRAVITY_MS2 * PIXELS_PER_METER;
    const BOUNCE = 0.25;
    const FRICTION = 0.85;

    // Console & Game State
    let isSlotOpen = false;
    let insertedDisc = null;
    let activeDrag = null;

    // Shelf resting coordinates inside #game-arena (820 x 760)
    // Bookshelf is at right: 25px (left: 515px, width: 280px), bottom: 20px (top: 410px, height: 330px)
    // Top shelf floor: y = 569px | Bottom shelf floor: y = 727px
    const initialShelfLayouts = {
        "dvd-rubiks":  { x: 534, y: 437 }, // Top shelf left (vertical)
        "dvd-martial": { x: 578, y: 535 }, // Top shelf middle (flat)
        "dvd-games":   { x: 532, y: 691 }, // Bottom shelf left (flat)
        "dvd-math":    { x: 676, y: 595 }, // Bottom shelf middle (vertical)
        "dvd-coding":  { x: 726, y: 595 }  // Bottom shelf right (vertical)
    };

    // Static solid platforms so DVDs rest on shelf ledges & console without falling through
    const platforms = [
        { x: 525, y: 569, w: 260, h: 12 }, // Bookshelf middle divider
        { x: 525, y: 727, w: 260, h: 13 }, // Bookshelf bottom floor
        { x: 25,  y: 605, w: 390, h: 135 } // Console top surface
    ];

    // Initialize DVD Physics Objects
    const discs = Array.from(document.querySelectorAll(".dvd-case")).map((el) => {
        const start = initialShelfLayouts[el.id] || { x: 450, y: 450 };
        const disc = {
            el,
            id: el.id,
            link: el.dataset.link,
            title: el.dataset.title,
            x: start.x,
            y: start.y,
            vx: 0,
            vy: 0,
            width: el.offsetWidth,
            height: el.offsetHeight,
            isDragging: false,
            isInserted: false,
            restingOnShelf: true
        };
        updateDiscPosition(disc);
        setupDragHandlers(disc);
        return disc;
    });

    function updateDiscPosition(disc) {
        disc.el.style.left = `${disc.x}px`;
        disc.el.style.top = `${disc.y}px`;
    }

    // Console: OPEN / CLOSE Button
    btnOpenClose.addEventListener("click", () => {
        isSlotOpen = !isSlotOpen;
        updateSlotUI();
    });

    function updateSlotUI() {
        dvdSlot.classList.remove("open", "closed", "has-disc");
        if (insertedDisc) {
            dvdSlot.classList.add("has-disc");
            slotStatus.textContent = insertedDisc.title.toUpperCase();
            btnEject.style.display = "inline-block";
        } else if (isSlotOpen) {
            dvdSlot.classList.add("open");
            slotStatus.textContent = "OPEN - DROP DVD";
            btnEject.style.display = "none";
        } else {
            dvdSlot.classList.add("closed");
            slotStatus.textContent = "CLOSED";
            btnEject.style.display = "none";
        }
    }

    // Console: START Button
    btnStart.addEventListener("click", () => {
        if (!insertedDisc) {
            statusMessage.textContent = "Error: No DVD inserted! Open slot and insert a disc first.";
            statusMessage.style.color = "#f87171";
            return;
        }
        if (isSlotOpen) {
            // Automatically close tray when starting playback
            isSlotOpen = false;
            updateSlotUI();
        }
        monitorPlaceholder.style.display = "none";
        hobbyIframe.style.display = "block";
        hobbyIframe.src = insertedDisc.link;
    });

    // Console: EJECT Button
    btnEject.addEventListener("click", () => {
        if (!insertedDisc) return;
        const disc = insertedDisc;
        insertedDisc = null;
        isSlotOpen = true;

        disc.isInserted = false;
        disc.el.classList.remove("inserted");
        // Pop out just above the console
        disc.x = 120;
        disc.y = 530;
        disc.vx = 60;
        disc.vy = -180;
        updateDiscPosition(disc);

        // Reset monitor screen
        hobbyIframe.style.display = "none";
        hobbyIframe.src = "";
        monitorPlaceholder.style.display = "block";
        statusMessage.textContent = "Disc Ejected — Slot Open";
        statusMessage.style.color = "#38bdf8";

        updateSlotUI();
    });

    // Drag & Drop (Mouse + Touch)
    function setupDragHandlers(disc) {
        let offsetX = 0;
        let offsetY = 0;

        const onPointerDown = (e) => {
            if (disc.isInserted) return;
            e.preventDefault();
            const arenaRect = arena.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;

            disc.isDragging = true;
            disc.restingOnShelf = false;
            disc.vx = 0;
            disc.vy = 0;
            activeDrag = disc;

            offsetX = clientX - arenaRect.left - disc.x;
            offsetY = clientY - arenaRect.top - disc.y;
        };

        const onPointerMove = (e) => {
            if (!disc.isDragging) return;
            e.preventDefault();
            const arenaRect = arena.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;

            let newX = clientX - arenaRect.left - offsetX;
            let newY = clientY - arenaRect.top - offsetY;

            // Enforce outer arena borders while dragging
            const maxX = arena.clientWidth - disc.width;
            const maxY = arena.clientHeight - disc.height;
            disc.x = Math.max(0, Math.min(newX, maxX));
            disc.y = Math.max(0, Math.min(newY, maxY));

            updateDiscPosition(disc);
        };

        const onPointerUp = () => {
            if (!disc.isDragging) return;
            disc.isDragging = false;
            activeDrag = null;

            // Check if dropped inside the console slot while OPEN
            if (isSlotOpen && !insertedDisc && isOverlappingSlot(disc)) {
                insertDiscIntoConsole(disc);
            }
        };

        disc.el.addEventListener("mousedown", onPointerDown);
        window.addEventListener("mousemove", onPointerMove);
        window.addEventListener("mouseup", onPointerUp);

        disc.el.addEventListener("touchstart", onPointerDown, { passive: false });
        window.addEventListener("touchmove", onPointerMove, { passive: false });
        window.addEventListener("touchend", onPointerUp);
    }

    function isOverlappingSlot(disc) {
        const arenaRect = arena.getBoundingClientRect();
        const slotRect = dvdSlot.getBoundingClientRect();

        const slotBox = {
            x: slotRect.left - arenaRect.left - 15,
            y: slotRect.top - arenaRect.top - 15,
            w: slotRect.width + 30,
            h: slotRect.height + 30
        };

        return (
            disc.x < slotBox.x + slotBox.w &&
            disc.x + disc.width > slotBox.x &&
            disc.y < slotBox.y + slotBox.h &&
            disc.y + disc.height > slotBox.y
        );
    }

    function insertDiscIntoConsole(disc) {
        disc.isInserted = true;
        disc.vx = 0;
        disc.vy = 0;
        disc.el.classList.add("inserted");
        insertedDisc = disc;

        statusMessage.textContent = `Loaded "${disc.title}" — Press START to play!`;
        statusMessage.style.color = "#4ade80";
        updateSlotUI();
    }

    // Physics Simulation Loop (9.81 m/s^2 Gravity + Border Collisions)
    let lastTimestamp = performance.now();

    function physicsLoop(now) {
        const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
        lastTimestamp = now;

        const arenaW = arena.clientWidth;
        const arenaH = arena.clientHeight;

        discs.forEach((disc) => {
            if (disc.isDragging || disc.isInserted) return;

            const prevY = disc.y;

            // Apply Gravity (9.81 m/s^2)
            disc.vy += GRAVITY * dt;
            disc.x += disc.vx * dt;
            disc.y += disc.vy * dt;

            // Left & Right Arena Borders
            if (disc.x < 0) {
                disc.x = 0;
                disc.vx = -disc.vx * BOUNCE;
            } else if (disc.x + disc.width > arenaW) {
                disc.x = arenaW - disc.width;
                disc.vx = -disc.vx * BOUNCE;
            }

            // Top Arena Border
            if (disc.y < 0) {
                disc.y = 0;
                disc.vy = 0;
            }

            // Solid Platforms (Shelf Ledges & Console Top)
            platforms.forEach((plat) => {
                const withinX = disc.x + disc.width > plat.x + 4 && disc.x < plat.x + plat.w - 4;
                const wasAbove = prevY + disc.height <= plat.y + 8;
                const nowBelow = disc.y + disc.height >= plat.y;

                if (withinX && wasAbove && nowBelow && disc.vy >= 0) {
                    disc.y = plat.y - disc.height;
                    if (Math.abs(disc.vy) < 40) {
                        disc.vy = 0;
                    } else {
                        disc.vy = -disc.vy * BOUNCE;
                    }
                    disc.vx *= FRICTION;
                }
            });

            // Bottom Arena Border (Floor)
            if (disc.y + disc.height > arenaH) {
                disc.y = arenaH - disc.height;
                if (Math.abs(disc.vy) < 40) {
                    disc.vy = 0;
                } else {
                    disc.vy = -disc.vy * BOUNCE;
                }
                disc.vx *= FRICTION;
            }

            updateDiscPosition(disc);
        });

        requestAnimationFrame(physicsLoop);
    }

    requestAnimationFrame(physicsLoop);
});
