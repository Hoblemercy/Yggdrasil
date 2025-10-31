
// SELECTORS
const openBtn = document.querySelector(".nav-btn[data-panel='anonymous']");
const overlay = document.querySelector(".overlay");
const sheet = document.getElementById("anonymousPanel");
const closeBtn = document.getElementById("sheetCloseBtn");

const revealBox = document.getElementById("anonLinkReveal");
const revealText = document.getElementById("anonLinkText");
const qrCanvas = document.getElementById("qrCodeCanvas");
const qrHint = document.getElementById("qrHint");

const copyBtn = document.getElementById("copyLink");
const waBtn = document.getElementById("shareWa");
const tgBtn = document.getElementById("shareTG");
const nativeBtn = document.getElementById("shareNative");

// Get anon username from localStorage
let anonUsername = localStorage.getItem("anon_username");
if (!anonUsername) {
  anonUsername = "anon_" + Math.random().toString(36).substr(2,6);
  localStorage.setItem("anon_username", anonUsername);
}

// Build user anonymous link
let cleanLink = `${location.origin}/anon.html?${anonUsername}`;

// Generate QR code
function generateQR(url) {
  const qr = new QRious({
    element: qrCanvas,
    value: url,
    size: 140,
    level: "H"
  });
}

// OPEN SHEET
openBtn.onclick = () => {
  document.body.classList.add("overlay-active");
  gsap.to(sheet, {y:0, duration:.35, ease:"power3.out"});

  revealLink(cleanLink);
  generateQR(cleanLink);

  navigator.vibrate?.(12);
};

// CLOSE SHEET
function closeSheet() {
  gsap.to(sheet,{y:"100%",duration:.35,ease:"power3.in"});
  document.body.classList.remove("overlay-active");
  navigator.vibrate?.(8);
}

overlay.onclick = closeSheet;
closeBtn.onclick = closeSheet;

// LINK REVEAL
function revealLink(link) {
  revealText.textContent = link;
  gsap.fromTo(revealBox,{opacity:0,y:8},{opacity:1,y:0,duration:.35});
  gsap.fromTo(revealText,{opacity:0,y:6},{opacity:1,y:0,duration:.35,delay:.1});
}

// COPY
copyBtn.onclick = async () => {
  await navigator.clipboard.writeText(cleanLink);
  navigator.vibrate?.(15);
  showToast("Anonymous link copied ✅", "success");
};

// WHATSAPP
waBtn.onclick = () => {
  window.open(`https://wa.me/?text=${encodeURIComponent(cleanLink)}`, "_blank");
  navigator.vibrate?.(15);
};

// TELEGRAM + Pulse
tgBtn.onclick = () => {
  tgBtn.classList.add("pulsing");
  setTimeout(()=>tgBtn.classList.remove("pulsing"),1200);
  window.open(`https://t.me/share/url?url=${encodeURIComponent(cleanLink)}&text=${encodeURIComponent("Send me a message 💬🔥")}`,"_blank");
  navigator.vibrate?.(18);
};

// NATIVE SHARE + TikTok splash
nativeBtn.onclick = async () => {
  nativeBtn.classList.add("splashing");
  setTimeout(()=>nativeBtn.classList.remove("splashing"),450);
  navigator.vibrate?.(15);

  if (navigator.share) {
    try {
      await navigator.share({
        title:"Anonymous Message",
        text:"Send me a message 👇",
        url:cleanLink
      });
    } catch {}
  } else {
    await navigator.clipboard.writeText(cleanLink);
    showToast("Anonymous link copied ✅", "success");
  }
};

// QR Canvas click: open/share
qrCanvas.onclick = async () => {
  navigator.vibrate?.(12);
  if (navigator.share) {
    try {
      await navigator.share({
        title: "Anonymous Message",
        text: "Send me a message 👇",
        url: cleanLink
      });
    } catch {
      window.open(cleanLink, "_blank");
    }
  } else {
    await navigator.clipboard.writeText(cleanLink);
    showToast("Anonymous link copied! ✅", "success");
  }
};

// Tap QR hint triggers same action
qrHint.onclick = () => qrCanvas.click();

