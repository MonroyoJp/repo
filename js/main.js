document.addEventListener("DOMContentLoaded", () => {
  const slidesContainer = document.querySelector(".slides");
  const flash = document.querySelector(".camera-flash");
  const shutterBtn = document.querySelector(".shutter-btn img");
  const preview = document.querySelector(".captured-image-preview img");
  const navigationBtn = document.querySelector(".third-row .screen-navigator-panel");

  const slideCount = 15;
  let current = 0;
  let flashEnabled = true;
  let isShowing = true;
  let videosCache = {};

  // Reusable canvas + image for screenshot animation
  const captureCanvas = document.createElement("canvas");
  const ctx = captureCanvas.getContext("2d");
  const screenshotImg = document.createElement("img");
  screenshotImg.className = "screenshot-clone";
  screenshotImg.style.display = "none";
  document.body.appendChild(screenshotImg);

  const noFlashIcon = document.querySelector(".no-flash-icon img");
  const noFlashRight = document.querySelector(".no-flash-right img");

  function updateFlashIcons() {
    const on = "img/ios-flash-6.svg";
    const off = "img/no-flash.png";
    noFlashIcon.src = flashEnabled ? on : off;
    noFlashRight.src = flashEnabled ? on : off;
  }
  updateFlashIcons();

  noFlashIcon.parentElement.onclick = noFlashRight.parentElement.onclick = () => {
    flashEnabled = !flashEnabled;
    updateFlashIcons();
  };

  // Load first slide
  loadSlide(current);

  function loadSlide(index) {
    if (videosCache[index]) return videosCache[index];

    const slide = document.createElement("div");
    slide.className = "slide";
    if (index === current) slide.classList.add("active");

    const video = document.createElement("video");
    video.className = "bg-video";
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = `slides_videos/${index + 1}.mp4`;

    const grid = document.createElement("div");
      grid.className = "grid";
      if (!isShowing) {
        gsap.set(grid, { opacity: 0, scale: 0.8 });
      }


    const content = document.createElement("div");
    content.className = "content";
    content.innerHTML = `<p class="slide-title"></p><p></p>`;

    slide.append(video, grid, content);
    slidesContainer.appendChild(slide);
    videosCache[index] = slide;
    return slide;
  }

  function cleanupSlides() {
    for (const [index, slide] of Object.entries(videosCache)) {
      if (Math.abs(index - current) > 1) {
        slide.remove();
        delete videosCache[index];
      }
    }
  }

  // Load and autoplay the first slide
const firstSlide = loadSlide(current);
const firstVideo = firstSlide.querySelector("video");

// Wait until the video can play, then start it
firstVideo.addEventListener("canplay", () => {
  firstVideo.play().catch(err => console.warn("Autoplay blocked:", err));
});


  // ---------- TRANSITION ----------
  function captureTransition(nextIndex) {
  const currentSlide = videosCache[current];
  const nextSlide = loadSlide(nextIndex);
  const currentVideo = currentSlide.querySelector("video");
  const nextVideo = nextSlide.querySelector("video");

  gsap.killTweensOf([flash, currentSlide, nextSlide, screenshotImg]);

  // --- Flash effect ---
  if (flashEnabled) {
    gsap.timeline()
      .set(flash, { backgroundColor: "#fff" })
      .to(flash, { opacity: 1, duration: 0.08, ease: "power2.out" })
      .to(flash, { opacity: 0, duration: 0.25, ease: "power1.inOut" });
  }

  // --- Take screenshot of current frame ---
  try {
    captureCanvas.width = currentVideo.videoWidth || 640;
    captureCanvas.height = currentVideo.videoHeight || 360;
    ctx.drawImage(currentVideo, 0, 0, captureCanvas.width, captureCanvas.height);
    screenshotImg.src = captureCanvas.toDataURL("image/png");
    screenshotImg.style.display = "block";

    gsap.set(screenshotImg, {
      position: "fixed",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      scale: 1,
      opacity: 1,
      transformOrigin: "50% 50%",
      zIndex: 9999
    });
  } catch (err) {
    console.warn("Frame capture failed:", err);
  }

  // --- Step 1: blur + initial scale pulse ---
  gsap.to(currentSlide, { filter: "blur(10px)", duration: 0.4, ease: "power2.inOut" });

  const tl = gsap.timeline();

  tl.to(screenshotImg, {
    scale: 0.85,
    duration: 0.1,
    ease: "power2.out"
  })
  .to(screenshotImg, {}, "+=0.02") // brief hold
  .add(() => {
    // compute preview destination offsets
    const prevRect = preview.getBoundingClientRect();
    const deltaX = prevRect.left + prevRect.width / 2 - window.innerWidth / 2;
    const deltaY = prevRect.top + prevRect.height / 2 - window.innerHeight / 2;

    // --- Step 2: scale down while flying ---
    gsap.to(screenshotImg, {
      scale: 0.25,
      x: deltaX,
      y: deltaY,
      duration: 1.0,
      ease: "power4.inOut",
      onComplete: () => {
        gsap.to(screenshotImg, {
          opacity: 0,
          duration: 0.4,
          ease: "power1.out",
          onComplete: () => (screenshotImg.style.display = "none")
        });
      }
    });
  }, "+=0.1");

  // --- Transition to next slide ---
  currentSlide.classList.remove("active");
  nextSlide.classList.add("active");
  nextSlide.style.filter = "blur(10px)";
  nextSlide.style.opacity = 1;

  if (nextVideo) {
    nextVideo.currentTime = 0;

    // Wait until slide transition is visible before playing
    setTimeout(() => {
      nextVideo.play().catch(err => console.warn("Autoplay blocked:", err));
    }, 1200); // 1.2s pause to match GSAP fade-in
  }


  gsap.to(nextSlide, {
    filter: "blur(0px)",
    scale: 1.02,
    duration: 1.2,
    ease: "power2.out",
    onComplete: () => gsap.to(nextSlide, { scale: 1, duration: 0.3 })
  });

  // --- Update preview image ---
  setTimeout(() => {
    try {
      captureCanvas.width = nextVideo.videoWidth || 640;
      captureCanvas.height = nextVideo.videoHeight || 360;
      ctx.drawImage(nextVideo, 0, 0, captureCanvas.width, captureCanvas.height);
       if (nextIndex === slideCount - 1){
        preview.src = `img/${nextIndex + 1}.png`;
      } else {
        preview.src = `img/${nextIndex + 2}.png`;
      }

    } catch {}
  }, 600);

  current = nextIndex;
  cleanupSlides();
}


  // ---------- NAVIGATION ----------

  // Cache elements only once
  const leftNav = document.querySelector(".navigation.left");
  const rightNav = document.querySelector(".navigation.right");
  const ratioWrapper = document.querySelector(".img-ratio-wrapper");
  const ratiosEl = document.querySelectorAll(".img-ratio");
  const gridEls = document.querySelectorAll(".grid");

  // Clone once and reuse
  const navBtnClone = navigationBtn.cloneNode(true);
  navBtnClone.classList.add("clone-nav");
  navBtnClone.addEventListener("click", () => showNavigation());
  let cloneVisible = false;

  navigationBtn.addEventListener("click", () => showNavigation());

  function showNavigation() {
    gsap.killTweensOf([leftNav, rightNav, ratioWrapper, ...gridEls, navBtnClone]);

    if (isShowing) {
      // hide panels
      gsap.to(leftNav, { x: -400, duration: 1.0, ease: "bounce.out", overwrite: "auto" });
      gsap.to(rightNav, { x: 400, duration: 1.0, delay: 0.1, ease: "bounce.out", overwrite: "auto" });

      // fade out all grids (even in cached slides)
      document.querySelectorAll(".grid").forEach(grid => {
        gsap.to(grid, { scale: 0.8, opacity: 0, duration: 0.35, ease: "power1.out", overwrite: "auto" });
      });

      // hide ratio panel
      gsap.to(ratioWrapper, {
        x: 275,
        opacity: 0,
        height: 0,
        duration: 1.0,
        delay: 0.1,
        ease: "bounce.out",
        overwrite: "auto",
        onComplete: () => {
          if (!cloneVisible) showCloneButton();
          isShowing = false;
        }
      });
    } else {
      // show panels
      hideCloneButton();
      gsap.to(leftNav, { x: 0, duration: 1.0, ease: "bounce.out", overwrite: "auto" });
      gsap.to(rightNav, { x: 0, duration: 1.0, delay: 0.1, ease: "bounce.out", overwrite: "auto" });

      // fade in all grids only when showing
      document.querySelectorAll(".grid").forEach(grid => {
        gsap.to(grid, { scale: 1.0, opacity: 1, duration: 0.35, ease: "power1.out", overwrite: "auto" });
      });

      // show ratio panel
      gsap.to(ratioWrapper, {
        x: 0,
        height: "290px",
        opacity: 1,
        duration: 1.0,
        delay: 0.1,
        ease: "bounce.out",
        overwrite: "auto",
        onComplete: () => {
          isShowing = true;
        }
      });
    }
  }

  // Smooth reusable clone animation (optimized)
  function showCloneButton() {
    cloneVisible = true;
    document.body.appendChild(navBtnClone);
    gsap.fromTo(
      navBtnClone,
      { x: 100, opacity: 0 },
      { x: 0, opacity: 0.9, duration: 0.6, ease: "power1.out", overwrite: "auto" }
    );
  }

  function hideCloneButton() {
    if (!cloneVisible) return;
    cloneVisible = false;
    gsap.to(navBtnClone, {
      x: 100,
      opacity: 0,
      duration: 0.4,
      ease: "power1.inOut",
      overwrite: "auto",
      onComplete: () => navBtnClone.remove()
    });
  }


  // ---------- INPUT EVENTS ----------
  shutterBtn.addEventListener("click", () => {
    const next = (current + 1) % slideCount;
    captureTransition(next);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") {
      const next = (current + 1) % slideCount;
      captureTransition(next);
    } else if (e.key === "ArrowLeft") {
      const prev = (current - 1 + slideCount) % slideCount;
      captureTransition(prev);
    }
  });
});
