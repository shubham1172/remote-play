document.addEventListener("DOMContentLoaded", () => {
    // --- WebSocket Setup ---
    let ws;
    if (location.protocol === 'https:') {
        ws = new WebSocket(`wss://${window.location.host}/ws`);
    } else {
        ws = new WebSocket(`ws://${window.location.host}/ws`);
    }

    // --- State and Constants ---
    const appThemeLocalKey = "darkModeLocal";
    const scrollSideLocalKey = "scrollSideLocal";
    const twoFingerScrollThreshold = 15; // Min pixel change to trigger a scroll
    let lastScrollY = 0;

    // --- DOM Elements ---
    const touchpad = document.getElementById("touchpad");
    const vscrollpad = document.getElementById("vscrollpad");
    const hscrollpad = document.getElementById("hscrollpad");
    const wrapper = document.getElementById("wrapper");
    const darkSwitch = document.getElementById("darkMode");
    const scrollSwitch = document.getElementById("scrollSide");

    // --- API and WebSocket Functions ---
    window.callEndpoint = function(endpoint) {
        // Note: The success of these calls depends on your server-side implementation.
        // If buttons don't work, check the server code that handles these endpoints.
        fetch(endpoint).catch(err => console.error(`Error calling endpoint ${endpoint}:`, err));
    };

    const sendWsMessage = (data) => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(data));
        }
    };
    
    // --- Feature Configuration ---
    function configureDisplayTheme() {
        const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        const localTheme = localStorage.getItem(appThemeLocalKey);

        if (localTheme === "dark" || (!localTheme && prefersDark)) {
            document.documentElement.classList.add("dark");
            darkSwitch.checked = true;
        } else {
            document.documentElement.classList.remove("dark");
            darkSwitch.checked = false;
        }
    }

    function configureScrollSide() {
        if (localStorage.getItem(scrollSideLocalKey) === "left") {
            wrapper.classList.add("scroll-left");
            scrollSwitch.checked = true;
        } else {
            wrapper.classList.remove("scroll-left");
            scrollSwitch.checked = false;
        }
    }

    // --- Hammer.js Gesture Setup ---
    const hammer = new Hammer.Manager(touchpad);
    const vscrollHammer = new Hammer.Manager(vscrollpad);
    const hscrollHammer = new Hammer.Manager(hscrollpad);

    // For single/double tap on main touchpad
    const singleTap = new Hammer.Tap({ event: "tap", taps: 1 });
    const doubleTap = new Hammer.Tap({ event: "doubletap", taps: 2 });
    hammer.add([doubleTap, singleTap]);
    doubleTap.recognizeWith(singleTap);
    singleTap.requireFailure(doubleTap);
    
    hammer.on("tap", () => sendWsMessage({ type: "tap" }));
    hammer.on("doubletap", () => sendWsMessage({ type: "doubletap" }));

    // For mouse movement and TWO-FINGER SCROLLING
    const pan = new Hammer.Pan({ threshold: 0, pointers: 0 });
    hammer.add(pan);

    hammer.on("panstart", (ev) => {
        if (ev.pointers.length === 2) {
            // Reset scroll tracking on new two-finger touch
            lastScrollY = ev.center.y;
        }
    });

    hammer.on("panmove", (ev) => {
        if (ev.pointers.length === 1) {
            // One finger: standard mouse move
            sendWsMessage({ type: "move", x: ev.deltaX * 1.5, y: ev.deltaY * 1.5 });
        } else if (ev.pointers.length === 2) {
            // Two fingers: vertical scroll
            const deltaY = lastScrollY - ev.center.y;
            if (Math.abs(deltaY) > twoFingerScrollThreshold) {
                const direction = deltaY > 0 ? "up" : "down";
                sendWsMessage({ type: "scrolly", y: direction });
                lastScrollY = ev.center.y; // Update position after scroll
            }
        }
    });

    // For dedicated scroll pads
    const vscroll = new Hammer.Pan({ event: "vscroll", direction: Hammer.DIRECTION_VERTICAL });
    const hscroll = new Hammer.Pan({ event: "hscroll", direction: Hammer.DIRECTION_HORIZONTAL });
    vscrollHammer.add(vscroll);
    hscrollHammer.add(hscroll);

    vscrollHammer.on("vscroll", (ev) => {
        if (ev.direction & Hammer.DIRECTION_UP) sendWsMessage({ type: "scrolly", y: "up" });
        if (ev.direction & Hammer.DIRECTION_DOWN) sendWsMessage({ type: "scrolly", y: "down" });
    });

    hscrollHammer.on("hscroll", (ev) => {
        if (ev.direction & Hammer.DIRECTION_LEFT) sendWsMessage({ type: "scrollx", x: "left" });
        if (ev.direction & Hammer.DIRECTION_RIGHT) sendWsMessage({ type: "scrollx", x: "right" });
    });

    // --- Event Listeners for Toggles ---
    darkSwitch.addEventListener('change', () => {
        document.documentElement.classList.toggle("dark");
        const theme = document.documentElement.classList.contains("dark") ? "dark" : "light";
        localStorage.setItem(appThemeLocalKey, theme);
    });

    scrollSwitch.addEventListener('change', () => {
        wrapper.classList.toggle("scroll-left");
        const side = wrapper.classList.contains("scroll-left") ? "left" : "right";
        localStorage.setItem(scrollSideLocalKey, side);
    });

    // --- Initializations ---
    configureDisplayTheme();
    configureScrollSide();
});