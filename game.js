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
    const BOUNCE = 0.2;
    const FRICTION = 0.85;

    // Console & Game State
    let isSlotOpen = false;
    let insertedDisc = null;

    // Shelf resting coordinates inside #game-arena (820 x 760)
    // Bookshelf is at right: 25px (left: 515px, width: 280px), bottom: 20px (top: 410px, height: 330px)
    // Top shelf floor: y = 569px | Bottom shelf floor: y = 727px
    const initialLayouts = {
        "movable-rubiks": { x: 722, y: 515 }, // Top shelf right corner
        "dvd-math":       { x: 527, y: 457 }, // Top stack (top)
        "dvd-rubiks":     { x: 527, y: 493 }, // Top stack (middle)
        "dvd-martial":    { x: 527, y: 529 }, // Top stack (bottom, on top shelf floor y=565)
        "dvd-coding":     { x: 527, y: 649 }, // Bottom-left stack (top)
        "dvd-games":      { x: 527, y: 685 }, // Bottom-left stack (bottom, on bottom floor y=723)
        "dvd-mystery":    { x: 657, y: 685 }  // Bottom-right ??? DVD (on bottom floor y=723)
    };

    // Static solid platforms so physics bodies rest on shelf ledges & console
    const platforms = [
        { x: 525, y: 565, w: 260, h: 16 }, // Bookshelf middle divider
        { x: 525, y: 723, w: 260, h: 17 }, // Bookshelf bottom floor
        { x: 25,  y: 605, w: 390, h: 135 } // Console top surface
    ];

    // Collect both DVDs and the movable Rubik's Cube into one physics body list
    const bodies = Array.from(document.querySelectorAll(".dvd-case, .physics-prop")).map((el) => {
        const start = initialLayouts[el.id] || { x: 450, y: 450 };
        const isDisc = el.classList.contains("dvd-case");
        const body = {
            el,
            id: el.id,
            isDisc,
            link: el.dataset.link || "",
            title: el.dataset.title || "Rubik's Cube",
            x: start.x,
            y: start.y,
            vx: 0,
            vy: 0,
            width: el.offsetWidth,
            height: el.offsetHeight,
            isDragging: false,
            isInserted: false
        };
        updateBodyPosition(body);
        setupDragHandlers(body);
        return body;
    });

    const discs = bodies.filter((b) => b.isDisc);

    function updateBodyPosition(body) {
        body.el.style.left = `${body.x}px`;
        body.el.style.top = `${body.y}px`;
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
        disc.x = 120;
        disc.y = 530;
        disc.vx = 60;
        disc.vy = -180;
        updateBodyPosition(disc);

        hobbyIframe.style.display = "none";
        hobbyIframe.src = "";
        monitorPlaceholder.style.display = "block";
        statusMessage.textContent = "Disc Ejected — Slot Open";
        statusMessage.style.color = "#38bdf8";

        updateSlotUI();
    });

    // Drag & Drop (Mouse + Touch)
    function setupDragHandlers(body) {
        let offsetX = 0;
        let offsetY = 0;

        const onPointerDown = (e) => {
            if (body.isInserted) return;
            e.preventDefault();
            const arenaRect = arena.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;

            body.isDragging = true;
            body.vx = 0;
            body.vy = 0;

            offsetX = clientX - arenaRect.left - body.x;
            offsetY = clientY - arenaRect.top - body.y;
        };

        const onPointerMove = (e) => {
            if (!body.isDragging) return;
            e.preventDefault();
            const arenaRect = arena.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;

            let newX = clientX - arenaRect.left - offsetX;
            let newY = clientY - arenaRect.top - offsetY;

            const maxX = arena.clientWidth - body.width;
            const maxY = arena.clientHeight - body.height;
            body.x = Math.max(0, Math.min(newX, maxX));
            body.y = Math.max(0, Math.min(newY, maxY));

            updateBodyPosition(body);
        };

        const onPointerUp = () => {
            if (!body.isDragging) return;
            body.isDragging = false;

            // Only DVDs can be inserted into the console slot
            if (body.isDisc && isSlotOpen && !insertedDisc && isOverlappingSlot(body)) {
                insertDiscIntoConsole(body);
            }
        };

        body.el.addEventListener("mousedown", onPointerDown);
        window.addEventListener("mousemove", onPointerMove);
        window.addEventListener("mouseup", onPointerUp);

        body.el.addEventListener("touchstart", onPointerDown, { passive: false });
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

    // Resolve AABB collision between two active bodies so DVDs & cube stack cleanly
    function resolveBodyCollision(a, b) {
        const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);

        if (overlapX <= 0 || overlapY <= 0) return;

        if (overlapY < overlapX) {
            // Vertical collision (stacking on top/bottom)
            const aIsAbove = a.y + a.height / 2 < b.y + b.height / 2;
            if (aIsAbove) {
                if (a.isDragging) {
                    b.y = a.y + a.height;
                    b.vy = 0;
                } else if (b.isDragging) {
                    a.y = b.y - a.height;
                    a.vy = 0;
                } else {
                    const share = overlapY / 2;
                    a.y -= share;
                    b.y += share;
                    if (a.vy > 0) {
                        a.vy = Math.abs(a.vy) < 40 ? 0 : -a.vy * BOUNCE;
                        a.vx *= FRICTION;
                    }
                    if (b.vy < 0) b.vy = 0;
                }
            } else {
                if (b.isDragging) {
                    a.y = b.y + b.height;
                    a.vy = 0;
                } else if (a.isDragging) {
                    b.y = a.y - b.height;
                    b.vy = 0;
                } else {
                    const share = overlapY / 2;
                    b.y -= share;
                    a.y += share;
                    if (b.vy > 0) {
                        b.vy = Math.abs(b.vy) < 40 ? 0 : -b.vy * BOUNCE;
                        b.vx *= FRICTION;
                    }
                    if (a.vy < 0) a.vy = 0;
                }
            }
        } else {
            // Horizontal collision (side-by-side bump)
            const aIsLeft = a.x + a.width / 2 < b.x + b.width / 2;
            if (a.isDragging) {
                b.x = aIsLeft ? a.x + a.width : a.x - b.width;
                b.vx = 0;
            } else if (b.isDragging) {
                a.x = aIsLeft ? b.x - a.width : b.x + b.width;
                a.vx = 0;
            } else {
                const share = overlapX / 2;
                if (aIsLeft) {
                    a.x -= share;
                    b.x += share;
                } else {
                    a.x += share;
                    b.x -= share;
                }
                const avgVx = (a.vx + b.vx) * 0.5;
                a.vx = avgVx * FRICTION;
                b.vx = avgVx * FRICTION;
            }
        }
    }

    // Physics Simulation Loop (9.81 m/s^2 Gravity + Borders + Stacking Collisions)
    let lastTimestamp = performance.now();

    function physicsLoop(now) {
        const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
        lastTimestamp = now;

        const arenaW = arena.clientWidth;
        const arenaH = arena.clientHeight;

        bodies.forEach((body) => {
            if (body.isDragging || body.isInserted) return;

            const prevY = body.y;

            // Apply Gravity (9.81 m/s^2)
            body.vy += GRAVITY * dt;
            body.x += body.vx * dt;
            body.y += body.vy * dt;

            // Left & Right Arena Borders
            if (body.x < 0) {
                body.x = 0;
                body.vx = -body.vx * BOUNCE;
            } else if (body.x + body.width > arenaW) {
                body.x = arenaW - body.width;
                body.vx = -body.vx * BOUNCE;
            }

            // Top Arena Border
            if (body.y < 0) {
                body.y = 0;
                body.vy = 0;
            }

            // Solid Platforms (Shelf Ledges & Console Top)
            platforms.forEach((plat) => {
                const withinX = body.x + body.width > plat.x + 4 && body.x < plat.x + plat.w - 4;
                const wasAbove = prevY + body.height <= plat.y + 10;
                const nowBelow = body.y + body.height >= plat.y;

                if (withinX && wasAbove && nowBelow && body.vy >= 0) {
                    body.y = plat.y - body.height;
                    if (Math.abs(body.vy) < 40) {
                        body.vy = 0;
                    } else {
                        body.vy = -body.vy * BOUNCE;
                    }
                    body.vx *= FRICTION;
                }
            });

            // Bottom Arena Border (Floor)
            if (body.y + body.height > arenaH) {
                body.y = arenaH - body.height;
                if (Math.abs(body.vy) < 40) {
                    body.vy = 0;
                } else {
                    body.vy = -body.vy * BOUNCE;
                }
                body.vx *= FRICTION;
            }
        });

        // Pairwise collisions so DVDs & the Rubik's Cube touch and stack on each other
        const activeBodies = bodies.filter((b) => !b.isInserted);
        for (let iteration = 0; iteration < 3; iteration++) {
            for (let i = 0; i < activeBodies.length; i++) {
                for (let j = i + 1; j < activeBodies.length; j++) {
                    resolveBodyCollision(activeBodies[i], activeBodies[j]);
                }
            }
        }

        // Re-clamp inside arena borders after collision push-outs
        activeBodies.forEach((body) => {
            body.x = Math.max(0, Math.min(body.x, arenaW - body.width));
            body.y = Math.max(0, Math.min(body.y, arenaH - body.height));
            updateBodyPosition(body);
        });

        requestAnimationFrame(physicsLoop);
    }

    requestAnimationFrame(physicsLoop);
});
