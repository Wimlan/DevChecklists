const content = document.querySelector("#checklist-content");
const dataPath = new URLSearchParams(window.location.search).get("data");
const storageKey = dataPath ? `devchecklists:${dataPath}` : null;

function reportStorageError(message) {
  let warning = content.querySelector(".storage-error");
  if (!warning) {
    warning = document.createElement("p");
    warning.className = "status-message storage-error";
    warning.setAttribute("role", "alert");
    content.prepend(warning);
  }
  warning.textContent = message;
}

function loadProgress() {
  let serialized;
  try {
    serialized = localStorage.getItem(storageKey);
  } catch (error) {
    reportStorageError(`Saved progress could not be loaded: ${error.message}`);
    return {};
  }

  if (serialized === null) {
    return {};
  }

  try {
    const progress = JSON.parse(serialized);
    if (!progress || typeof progress !== "object" || Array.isArray(progress)) {
      throw new Error("Saved progress has an invalid format.");
    }
    return progress;
  } catch (error) {
    reportStorageError(`Saved progress could not be loaded: ${error.message}`);
    return {};
  }
}

function saveProgress() {
  const progress = {};
  content.querySelectorAll("input[data-state-id]").forEach((checkbox) => {
    progress[checkbox.dataset.stateId] = checkbox.checked;
  });

  try {
    localStorage.setItem(storageKey, JSON.stringify(progress));
  } catch (error) {
    reportStorageError(`Progress could not be saved: ${error.message}`);
  }
}

function addCheckboxLabel(parent, text, id, stateId) {
  const label = document.createElement("label");
  label.className = "check-label";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.id = id;
  checkbox.dataset.stateId = stateId;
  label.append(checkbox, document.createTextNode(text));
  parent.append(label);
  return checkbox;
}

function renderChecklist(data) {
  if (!data || typeof data.title !== "string" || !Array.isArray(data.checklist)) {
    throw new Error("The checklist data has an invalid structure.");
  }

  document.title = `${data.title} checklist`;
  content.replaceChildren();
  const savedProgress = loadProgress();

  const header = document.createElement("header");
  header.className = "checklist-header";
  const title = document.createElement("h1");
  title.textContent = data.title;
  const privacyNote = document.createElement("p");
  privacyNote.className = "privacy-note";
  privacyNote.textContent = "Progress is saved in this browser only; it isn't sent to a server.";
  header.append(title, privacyNote);
  content.append(header);

  const sections = document.createElement("div");
  sections.className = "checklist-sections";
  const updateSectionCheckboxes = [];

  data.checklist.forEach((section, sectionIndex) => {
    if (typeof section.title !== "string" || !Array.isArray(section.items)) {
      throw new Error("A checklist section has an invalid structure.");
    }

    const sectionElement = document.createElement("section");
    sectionElement.className = "checklist-section";

    const heading = document.createElement("h2");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `section-${sectionIndex}`;
    checkbox.dataset.stateId = `section:${section.id || sectionIndex}`;
    checkbox.setAttribute("aria-label", `Mark ${section.title} complete`);
    const titleToggle = document.createElement("button");
    titleToggle.className = "section-title-toggle";
    titleToggle.type = "button";
    titleToggle.setAttribute("aria-expanded", "false");
    titleToggle.setAttribute("aria-controls", `section-content-${sectionIndex}`);
    const title = document.createElement("span");
    title.textContent = section.title;
    titleToggle.append(title);
    const toggle = document.createElement("button");
    toggle.className = "section-disclosure-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-label", `Toggle ${section.title} section`);
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", `section-content-${sectionIndex}`);
    const indicator = document.createElement("span");
    indicator.textContent = "+";
    toggle.append(indicator);
    heading.append(titleToggle);
    const headingRow = document.createElement("div");
    headingRow.className = "section-heading-row";
    headingRow.append(checkbox, heading, toggle);
    sectionElement.append(headingRow);

    const sectionContent = document.createElement("div");
    sectionContent.id = `section-content-${sectionIndex}`;
    sectionContent.hidden = true;
    const toggleSection = () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      titleToggle.setAttribute("aria-expanded", String(!expanded));
      sectionContent.hidden = expanded;
      indicator.textContent = expanded ? "+" : "−";
    };
    titleToggle.addEventListener("click", toggleSection);
    toggle.addEventListener("click", toggleSection);
    headingRow.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("input, button, a, label")) {
        return;
      }
      toggleSection();
    });

    const items = document.createElement("ul");
    items.className = "checklist-items";
    const itemCheckboxes = [];
    section.items.forEach((item, itemIndex) => {
      if (typeof item.text !== "string") {
        throw new Error("A checklist item has an invalid structure.");
      }

      const listItem = document.createElement("li");
      listItem.className = "checklist-item";
      itemCheckboxes.push(addCheckboxLabel(
        listItem,
        item.text,
        `item-${sectionIndex}-${itemIndex}`,
        `item:${item.id || `${sectionIndex}-${itemIndex}`}`,
      ));

      if (typeof item.note === "string" && item.note.length > 0) {
        const note = document.createElement("p");
        note.className = "note";
        const noteLabel = document.createElement("span");
        noteLabel.className = "note-label";
        noteLabel.textContent = "Note";
        note.append(noteLabel, document.createTextNode(item.note));
        listItem.append(note);
      }

      items.append(listItem);
    });
    const updateSectionCheckbox = () => {
      const checkedItems = itemCheckboxes.filter((itemCheckbox) => itemCheckbox.checked).length;
      checkbox.checked = itemCheckboxes.length > 0 && checkedItems === itemCheckboxes.length;
      checkbox.indeterminate = checkedItems > 0 && checkedItems < itemCheckboxes.length;
    };
    updateSectionCheckboxes.push(updateSectionCheckbox);
    checkbox.addEventListener("change", () => {
      itemCheckboxes.forEach((itemCheckbox) => {
        itemCheckbox.checked = checkbox.checked;
      });
      updateSectionCheckbox();
      saveProgress();
    });
    itemCheckboxes.forEach((itemCheckbox) => {
      itemCheckbox.addEventListener("change", () => {
        updateSectionCheckbox();
        saveProgress();
      });
    });
    sectionContent.append(items);

    if (Array.isArray(section.links) && section.links.length > 0) {
      const referencesHeading = document.createElement("h3");
      referencesHeading.className = "reference-heading";
      referencesHeading.textContent = "References";
      const links = document.createElement("ul");
      links.className = "reference-links";
      section.links.forEach((url) => {
        const listItem = document.createElement("li");
        const link = document.createElement("a");
        link.href = url;
        link.textContent = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        listItem.append(link);
        links.append(listItem);
      });
      sectionContent.append(referencesHeading, links);
    }

    sectionElement.append(sectionContent);
    sections.append(sectionElement);
  });

  content.append(sections);
  content.querySelectorAll("input[data-state-id]").forEach((checkbox) => {
    checkbox.checked = savedProgress[checkbox.dataset.stateId] === true;
  });
  updateSectionCheckboxes.forEach((updateSectionCheckbox) => updateSectionCheckbox());
}

if (!dataPath) {
  content.innerHTML = '<p class="status-message" role="alert">No checklist was selected. Return to <a href="index.html">all checklists</a>.</p>';
} else {
  fetch(dataPath)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Could not load checklist (${response.status}).`);
      }
      return response.json();
    })
    .then(renderChecklist)
    .catch((error) => {
      const message = document.createElement("p");
      message.className = "status-message";
      message.setAttribute("role", "alert");
      message.textContent = `Unable to display this checklist: ${error.message}`;
      content.replaceChildren(message);
    });
}
