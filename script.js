
/* ============================================
   WILD & FREE
   MAIN WEBSITE JAVASCRIPT — CORRECTED
============================================ */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const ANIMAL_API_URL =
  "https://script.google.com/macros/s/AKfycbwDvdVdEAGSlRSz3uZCBJCvriogIjlSCJy9_bS6O1CfgZrvS01QsYDaHA0XajFvjcVbUA/exec";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_PHOTOS_PER_ANIMAL = 5;


/* ============================================
   WEBSITE YEAR
============================================ */

const yearElement = $("#year");
if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}


/* ============================================
   TOAST MESSAGES
============================================ */

let toastTimer = null;

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3500);
}


/* ============================================
   MODAL FUNCTIONS
============================================ */

function openModal(selector) {
  const modal = $(selector);
  if (!modal) return;

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

  const firstField = modal.querySelector(
    "input:not([type='hidden']), textarea, select, button"
  );

  if (firstField) {
    setTimeout(() => firstField.focus(), 0);
  }
}

function closeModal(modal) {
  if (!modal) return;

  modal.classList.remove("show");
  modal.setAttribute("aria-hidden", "true");

  if (!$(".modal.show")) {
    document.body.style.overflow = "";
  }
}

$$("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    closeModal(button.closest(".modal"));
  });
});

$$(".modal").forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) {
      closeModal(modal);
    }
  });
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    $$(".modal.show").forEach(closeModal);
  }
});


/* ============================================
   MOBILE NAVIGATION
============================================ */

const menuToggle = $("#menuToggle");
const mainNav = $("#mainNav");

if (menuToggle && mainNav) {
  menuToggle.setAttribute("aria-expanded", "false");

  menuToggle.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("open");

    menuToggle.setAttribute("aria-expanded", String(isOpen));

    menuToggle.setAttribute(
      "aria-label",
      isOpen ? "Close navigation" : "Open navigation"
    );
  });

  $$("#mainNav a").forEach(link => {
    link.addEventListener("click", () => {
      mainNav.classList.remove("open");

      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open navigation");
    });
  });
}


/* ============================================
   FORM STATUS MESSAGES
============================================ */

function setFormMessage(form, message, isError = false) {
  const status = $(".form-message", form);
  if (!status) return;

  status.textContent = message;
  status.style.color = isError ? "#a83232" : "#526b21";
}


/* ============================================
   HONEYPOT FIELD
============================================ */

function ensureHoneypot(form) {
  let field = $('input[name="website"]', form);

  if (field) return field;

  const wrapper = document.createElement("div");

  wrapper.setAttribute("aria-hidden", "true");
  wrapper.style.position = "absolute";
  wrapper.style.left = "-10000px";
  wrapper.style.top = "auto";
  wrapper.style.width = "1px";
  wrapper.style.height = "1px";
  wrapper.style.overflow = "hidden";

  field = document.createElement("input");

  field.type = "text";
  field.name = "website";
  field.autocomplete = "off";
  field.tabIndex = -1;
  field.setAttribute("aria-hidden", "true");

  wrapper.appendChild(field);
  form.appendChild(wrapper);

  return field;
}


/* ============================================
   GOOGLE APPS SCRIPT MESSAGE VALIDATION
============================================ */

function isGoogleAppsScriptOrigin(origin) {
  try {
    const host = new URL(origin).hostname.toLowerCase();

    return (
      host === "script.google.com" ||
      host === "googleusercontent.com" ||
      host.endsWith(".googleusercontent.com")
    );

  } catch (error) {
    return false;
  }
}


/* ============================================
   REQUEST TOKEN
============================================ */

function makeRequestToken() {
  return "wf_" + Date.now() + "_" +
    Math.random().toString(36).slice(2, 14);
}


/* ============================================
   SHARED POST TRANSPORT

   Actions:
   adoption
   general
   animal
   photo
============================================ */

function sendPublicPost(action, payload, form, options = {}) {

  return new Promise((resolve, reject) => {

    const requestToken = makeRequestToken();

    const iframeName =
      "wildFreeFrame_" +
      requestToken.replace(/[^a-zA-Z0-9_]/g, "");

    const iframe = document.createElement("iframe");
    const transportForm = document.createElement("form");

    const honeypot = form ? ensureHoneypot(form) : null;

    iframe.name = iframeName;
    iframe.title = "Submission response";
    iframe.style.display = "none";

    transportForm.method = "POST";
    transportForm.action = ANIMAL_API_URL;
    transportForm.target = iframeName;
    transportForm.style.display = "none";


    /* Add hidden POST fields */

    function addField(name, value) {
      const input = document.createElement("input");

      input.type = "hidden";
      input.name = name;
      input.value = value == null ? "" : String(value);

      transportForm.appendChild(input);
    }

    addField("action", action);
    addField("payload", JSON.stringify(payload));
    addField("requestToken", requestToken);
    addField("website", honeypot ? honeypot.value : "");


    /* Request state */

    let finished = false;

    const timeoutMs = options.timeoutMs || 45000;

    let timeoutId;


    /* Cleanup */

    function cleanup() {
      if (finished) return;

      finished = true;

      clearTimeout(timeoutId);

      window.removeEventListener("message", handleMessage);

      iframe.remove();
      transportForm.remove();
    }


    /* Receive Apps Script response */

    function handleMessage(event) {

      if (!isGoogleAppsScriptOrigin(event.origin)) return;

      const response = event.data;

      if (
        !response ||
        response.type !== "WILDFREE_RESPONSE" ||
        response.requestToken !== requestToken ||
        response.action !== action
      ) {
        return;
      }

      cleanup();

      if (response.success === true) {

        resolve(response);

      } else {

        reject(
          new Error(
            response.message ||
            "The submission could not be completed."
          )
        );

      }
    }


    /* Register listener before sending */

    window.addEventListener("message", handleMessage);

    document.body.appendChild(iframe);
    document.body.appendChild(transportForm);


    /* Timeout */

    timeoutId = setTimeout(() => {

      cleanup();

      reject(
        new Error(
          "The server did not confirm the submission. Please contact the rescue team before submitting again."
        )
      );

    }, timeoutMs);


    /* Submit */

    try {

      transportForm.submit();

    } catch (error) {

      cleanup();
      reject(error);

    }

  });

}


/* ============================================
   ANIMAL LISTINGS — PUBLIC JSONP
============================================ */

const animalGrid = $("#animalGrid");

function showAnimalMessage(message) {
  if (!animalGrid) return;

  animalGrid.textContent = "";

  const box = document.createElement("div");
  box.className = "loading-message";

  const paragraph = document.createElement("p");
  paragraph.textContent = message;

  box.appendChild(paragraph);
  animalGrid.appendChild(box);
}


function loadAnimals() {
  if (!animalGrid) return;

  showAnimalMessage("Loading available animals...");

  const callbackName = "wildFreeAnimals_" + Date.now();

  const script = document.createElement("script");

  let finished = false;

  const timeout = setTimeout(() => {

    finish();

    showAnimalMessage(
      "Unable to load animal listings. Please try again later."
    );

  }, 15000);


  function finish() {
    if (finished) return;

    finished = true;

    clearTimeout(timeout);

    delete window[callbackName];

    script.remove();
  }


  window[callbackName] = function(response) {

    finish();

    if (!response || response.success !== true) {

      showAnimalMessage(
        "Animal listings are temporarily unavailable."
      );

      return;
    }

    const animals = Array.isArray(response.animals)
      ? response.animals
      : [];

    if (!animals.length) {

      showAnimalMessage(
        "No animals are currently listed for adoption. Please check again soon."
      );

      return;
    }

    animalGrid.textContent = "";

    animals.forEach(animal => {

      animalGrid.appendChild(
        createAnimalCard({
          animalName: animal.Animal_Name,
          animalId: animal.Animal_ID,
          species: animal.Species,
          age: animal.Age,
          gender: animal.Gender,
          description: animal.Description,
          photoUrl: animal.Photo_URL
        })
      );

    });

  };


  script.onerror = function() {

    finish();

    showAnimalMessage(
      "Unable to connect to animal listings. Please try again later."
    );

  };


  script.src =
    ANIMAL_API_URL +
    "?action=animals&callback=" +
    callbackName;

  document.body.appendChild(script);
}


/* ============================================
   ANIMAL CARD
============================================ */

function createAnimalCard(animal) {

  const card = document.createElement("article");
  card.className = "animal-card";

  const image = document.createElement("img");

  image.src = animal.photoUrl || "assets/logo.jpeg";

  image.alt =
    animal.animalName ||
    "Animal available for adoption";

  image.loading = "lazy";

  image.onerror = function() {

    image.onerror = null;
    image.src = "assets/logo.jpeg";

  };

  card.appendChild(image);


  const info = document.createElement("div");
  info.className = "animal-info";

  const details = document.createElement("div");

  const title = document.createElement("h3");

  title.textContent =
    animal.animalName || "Unnamed Animal";

  const meta = document.createElement("span");

  meta.className = "animal-meta";

  meta.textContent = [
    animal.species,
    animal.age,
    animal.gender
  ].filter(Boolean).join(" · ");

  details.appendChild(title);
  details.appendChild(meta);

  info.appendChild(details);


  const tag = document.createElement("span");

  tag.className = "tag";
  tag.textContent = "Looking for a home";

  info.appendChild(tag);

  card.appendChild(info);


  const description = document.createElement("p");

  description.textContent =
    animal.description ||
    "Contact us to know more about this animal.";

  card.appendChild(description);


  const button = document.createElement("button");

  button.className = "text-link adopt-trigger";
  button.type = "button";
  button.textContent = "Enquire to adopt ↗";

  button.addEventListener("click", () => {

    openAdoptionForm(
      animal.animalName,
      animal.animalId
    );

  });

  card.appendChild(button);

  return card;
}


/* ============================================
   OPEN ADOPTION FORM
============================================ */

function openAdoptionForm(animalName, animalId) {

  const animalInput = $("#adoptAnimal");
  const animalIdInput = $("#adoptAnimalId");

  if (animalInput) {
    animalInput.value = animalName || "";
  }

  if (animalIdInput) {
    animalIdInput.value = animalId || "";
  }

  openModal("#adoptModal");
}


/* Load public listings */

loadAnimals();


/* ============================================
   ANIMAL SUBMISSION MODAL
============================================ */

const postButton = $("#openPostForm");

if (postButton) {

  postButton.addEventListener("click", () => {
    openModal("#postModal");
  });

}


/* ============================================
   PHOTO VALIDATION

   Maximum five photographs.
   Maximum 2 MB each.
   JPG and PNG only.
============================================ */

function validateAnimalPhotos(files) {

  if (!files || files.length === 0) {
    return "Please select at least one photograph.";
  }

  if (files.length > MAX_PHOTOS_PER_ANIMAL) {
    return "You can upload a maximum of 5 photographs.";
  }

  for (const file of files) {

    if (!["image/jpeg", "image/png"].includes(file.type)) {

      return "Only JPG and PNG photographs are allowed.";

    }

    if (file.size > MAX_PHOTO_BYTES) {

      return (
        file.name +
        " exceeds the 2 MB limit. Please choose a smaller photograph."
      );

    }

  }

  return null;
}


/* ============================================
   CONVERT IMAGE TO BASE64
============================================ */

function fileToBase64(file) {

  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => {

      const result = String(reader.result || "");

      const comma = result.indexOf(",");

      if (comma < 0) {

        reject(
          new Error("Unable to read " + file.name + ".")
        );

        return;
      }

      resolve(result.slice(comma + 1));

    };


    reader.onerror = () => {

      reject(
        new Error("Unable to read " + file.name + ".")
      );

    };


    reader.readAsDataURL(file);

  });

}


/* ============================================
   GENERAL ENQUIRY FORM
============================================ */

const enquiryForm = $("#enquiryForm");

if (enquiryForm) {

  ensureHoneypot(enquiryForm);

  enquiryForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (!enquiryForm.reportValidity()) return;

    const button = enquiryForm.querySelector(
      'button[type="submit"]'
    );

    const data = new FormData(enquiryForm);

    const payload = {

      name: String(data.get("name") || "").trim(),

      mobile: String(data.get("mobile") || "").trim(),

      email: String(data.get("email") || "").trim(),

      subject: String(data.get("topic") || "").trim(),

      message: String(data.get("message") || "").trim()

    };


    if (button) button.disabled = true;

    setFormMessage(
      enquiryForm,
      "Submitting your enquiry..."
    );


    try {

      const response = await sendPublicPost(
        "general",
        payload,
        enquiryForm
      );

      setFormMessage(
        enquiryForm,
        response.message || "Your enquiry has been submitted."
      );

      showToast("Enquiry submitted successfully.");

      enquiryForm.reset();


    } catch (error) {

      setFormMessage(
        enquiryForm,
        error.message || "Unable to submit your enquiry.",
        true
      );

      showToast("Enquiry submission failed.");


    } finally {

      if (button) button.disabled = false;

    }

  });

}


/* ============================================
   ADOPTION ENQUIRY FORM
============================================ */

const adoptForm = $("#adoptForm");

if (adoptForm) {

  ensureHoneypot(adoptForm);

  adoptForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (!adoptForm.reportValidity()) return;

    const button = adoptForm.querySelector(
      'button[type="submit"]'
    );

    const data = new FormData(adoptForm);

    const payload = {

      animalId: String(data.get("animalId") || "").trim(),

      applicantName: String(data.get("name") || "").trim(),

      mobileNumber: String(data.get("mobile") || "").trim(),

      email: String(data.get("email") || "").trim(),

      reasonForAdoption: String(data.get("message") || "").trim()

    };


    if (!payload.animalId) {

      setFormMessage(
        adoptForm,
        "Please select an animal before submitting.",
        true
      );

      return;
    }


    if (button) button.disabled = true;

    setFormMessage(
      adoptForm,
      "Submitting your adoption enquiry..."
    );


    try {

      const response = await sendPublicPost(
        "adoption",
        payload,
        adoptForm
      );

      setFormMessage(
        adoptForm,
        response.message ||
        "Your adoption enquiry has been submitted."
      );

      showToast("Adoption enquiry submitted successfully.");

      adoptForm.reset();


    } catch (error) {

      setFormMessage(
        adoptForm,
        error.message || "Unable to submit your adoption enquiry.",
        true
      );

      showToast("Adoption enquiry submission failed.");


    } finally {

      if (button) button.disabled = false;

    }

  });

}


/* ============================================
   ANIMAL REGISTRATION AND PHOTO UPLOAD

   1. Register animal.
   2. Receive animal ID and submission token.
   3. Upload photographs sequentially.
   4. Display final result.
============================================ */

const postForm = $("#postForm");

if (postForm) {

  ensureHoneypot(postForm);

  postForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (!postForm.reportValidity()) return;


    /* Selected photographs */

    const photoInput = $('input[name="photos"]', postForm);

    const files = photoInput
      ? Array.from(photoInput.files || [])
      : [];


    /* Validate photographs */

    const photoError = validateAnimalPhotos(files);

    if (photoError) {

      setFormMessage(postForm, photoError, true);

      showToast(photoError);

      return;
    }


    /* Read registration fields */

    const data = new FormData(postForm);

    const payload = {

      listerName: String(
        data.get("listerName") || ""
      ).trim(),

      mobile: String(
        data.get("mobile") || ""
      ).trim(),

      animalName: String(
        data.get("animalName") || ""
      ).trim(),

      species: String(
        data.get("species") || ""
      ).trim(),

      breed: String(
        data.get("breed") || ""
      ).trim(),

      age: String(
        data.get("age") || ""
      ).trim(),

      gender: String(
        data.get("gender") || "Unknown"
      ).trim(),

      location: String(
        data.get("location") || ""
      ).trim(),

      description: String(
        data.get("description") || ""
      ).trim()

    };


    /* Disable submit button */

    const button = postForm.querySelector(
      'button[type="submit"]'
    );

    if (button) button.disabled = true;

    setFormMessage(
      postForm,
      "Registering the animal..."
    );


    let animalId = "";


    try {

      /* STEP 1: Register animal */

      const created = await sendPublicPost(
        "animal",
        payload,
        postForm
      );


      animalId = created.animalId;

      const submissionToken = created.submissionToken;


      if (!animalId || !submissionToken) {

        throw new Error(
          "The animal record was created, but the upload credentials were not returned. Please contact the rescue team."
        );

      }


      /* STEP 2: Upload photographs one by one */

      for (let index = 0; index < files.length; index++) {

        setFormMessage(
          postForm,
          "Uploading photograph " +
          (index + 1) +
          " of " +
          files.length +
          "..."
        );


        const base64 = await fileToBase64(files[index]);


        await sendPublicPost(
          "photo",
          {
            animalId: animalId,

            submissionToken: submissionToken,

            photos: [{
              fileName: files[index].name,
              mimeType: files[index].type,
              base64: base64
            }]

          },
          null,
          {
            timeoutMs: 60000
          }
        );

      }


      /* STEP 3: Success */

      setFormMessage(
        postForm,
        "Animal submitted successfully. Reference: " +
        animalId +
        ". Our team will review the listing."
      );

      showToast("Animal submitted for review.");

      postForm.reset();


    } catch (error) {

      const prefix = animalId
        ? "Animal reference " +
          animalId +
          " was created, but the remaining submission/photo upload did not finish. "
        : "";

      setFormMessage(
        postForm,
        prefix +
        (error.message || "Unable to submit the animal."),
        true
      );

      showToast("Animal submission needs attention.");


    } finally {

      if (button) button.disabled = false;

    }

  });

}
