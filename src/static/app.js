document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");

  function escapeHtml(text) {
    return text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function showMessage(text, type, title = "Update") {
    messageDiv.innerHTML = `
      <p class="message-title">${escapeHtml(title)}</p>
      <p class="message-text">${escapeHtml(text)}</p>
    `;
    messageDiv.className = `message ${type}`;
    messageDiv.classList.remove("hidden");

    setTimeout(() => {
      messageDiv.classList.add("hidden");
    }, 5000);
  }

  function createParticipantItem(activityName, participantEmail) {
    const participantItem = document.createElement("li");
    participantItem.className = "participant-item";

    const participantLabel = document.createElement("span");
    participantLabel.textContent = participantEmail;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "participant-delete-btn";
    deleteButton.dataset.activity = encodeURIComponent(activityName);
    deleteButton.dataset.email = encodeURIComponent(participantEmail);
    deleteButton.setAttribute("aria-label", `Unregister ${participantEmail} from ${activityName}`);
    deleteButton.title = "Unregister participant";

    const deleteIcon = document.createElement("span");
    deleteIcon.className = "participant-delete-icon";
    deleteIcon.setAttribute("aria-hidden", "true");
    deleteIcon.textContent = "✖";

    deleteButton.appendChild(deleteIcon);
    participantItem.appendChild(participantLabel);
    participantItem.appendChild(deleteButton);

    return participantItem;
  }

  function applyOptimisticSignup(activityName, participantEmail) {
    const activityCards = Array.from(activitiesList.querySelectorAll(".activity-card"));
    const activityCard = activityCards.find((card) => {
      const title = card.querySelector("h4");
      return title?.textContent === activityName;
    });

    if (!activityCard) {
      return;
    }

    const availabilityCount = activityCard.querySelector(".availability-count");
    const participantsSection = activityCard.querySelector(".participants-section");
    const emptyState = participantsSection?.querySelector(".participants-empty");
    let participantsList = participantsSection?.querySelector(".participants-list");

    if (participantsList) {
      const alreadyExists = Array.from(participantsList.querySelectorAll(".participant-item span")).some(
        (participantNode) => participantNode.textContent === participantEmail
      );
      if (!alreadyExists) {
        participantsList.appendChild(createParticipantItem(activityName, participantEmail));
      }
    } else if (participantsSection) {
      participantsList = document.createElement("ul");
      participantsList.className = "participants-list";
      participantsList.appendChild(createParticipantItem(activityName, participantEmail));
      if (emptyState) {
        emptyState.replaceWith(participantsList);
      } else {
        participantsSection.appendChild(participantsList);
      }
    }

    if (availabilityCount) {
      const currentCount = Number.parseInt(availabilityCount.textContent, 10);
      if (!Number.isNaN(currentCount)) {
        availabilityCount.textContent = String(Math.max(0, currentCount - 1));
      }
    }
  }

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities", { cache: "no-store" });
      const activities = await response.json();

      // Clear loading message
      activitiesList.innerHTML = "";
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;
        const participantsMarkup = details.participants.length
          ? `
            <ul class="participants-list">
              ${details.participants
                .map(
                  (participant) => `
                    <li class="participant-item">
                      <span>${escapeHtml(participant)}</span>
                      <button
                        type="button"
                        class="participant-delete-btn"
                        data-activity="${encodeURIComponent(name)}"
                        data-email="${encodeURIComponent(participant)}"
                        aria-label="Unregister ${escapeHtml(participant)} from ${escapeHtml(name)}"
                        title="Unregister participant"
                      >
                        <span class="participant-delete-icon" aria-hidden="true">&#10006;</span>
                      </button>
                    </li>
                  `
                )
                .join("")}
            </ul>
          `
          : '<p class="participants-empty">No participants yet. Be the first to join!</p>';

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p class="availability-line"><strong>Availability:</strong> <span class="availability-count">${spotsLeft}</span> spots left</p>
          <div class="participants-section">
            <p class="participants-title"><strong>Participants:</strong></p>
            ${participantsMarkup}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });
    } catch (error) {
      activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function unregisterParticipant(activityName, email) {
    const response = await fetch(
      `/activities/${encodeURIComponent(activityName)}/unregister?email=${encodeURIComponent(email)}`,
      {
        method: "POST",
      }
    );

    const result = await response.json();

    if (response.ok) {
      showMessage(
        `${email} has been unregistered and can join a different activity now.`,
        "success",
        `Unsubscribed from ${activityName}`
      );
      return;
    }

    showMessage(result.detail || "Could not unregister participant", "error", "Unsubscribe failed");
  }

  function applyOptimisticUnregister(deleteButton) {
    const participantItem = deleteButton.closest(".participant-item");
    const participantsList = deleteButton.closest(".participants-list");
    const activityCard = deleteButton.closest(".activity-card");
    const availabilityCount = activityCard?.querySelector(".availability-count");

    if (participantItem) {
      participantItem.remove();
    }

    if (availabilityCount) {
      const currentCount = Number.parseInt(availabilityCount.textContent, 10);
      if (!Number.isNaN(currentCount)) {
        availabilityCount.textContent = String(currentCount + 1);
      }
    }

    if (participantsList && participantsList.children.length === 0) {
      const emptyState = document.createElement("p");
      emptyState.className = "participants-empty";
      emptyState.textContent = "No participants yet. Be the first to join!";
      participantsList.replaceWith(emptyState);
    }
  }

  activitiesList.addEventListener("click", async (event) => {
    const deleteButton = event.target.closest(".participant-delete-btn");

    if (!deleteButton) {
      return;
    }

    const activityName = decodeURIComponent(deleteButton.dataset.activity);
    const email = decodeURIComponent(deleteButton.dataset.email);

    const confirmed = window.confirm(`Unregister ${email} from ${activityName}?`);
    if (!confirmed) {
      return;
    }

    applyOptimisticUnregister(deleteButton);

    try {
      await unregisterParticipant(activityName, email);
    } catch (error) {
      showMessage("Failed to unregister participant. Please try again.", "error", "Unsubscribe failed");
      console.error("Error unregistering participant:", error);
      await fetchActivities();
    }
  });

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        applyOptimisticSignup(activity, email);
        showMessage(result.message, "success", "Signup successful");
        void fetchActivities();
        signupForm.reset();
      } else {
        showMessage(result.detail || "An error occurred", "error", "Signup failed");
      }
    } catch (error) {
      showMessage("Failed to sign up. Please try again.", "error", "Signup failed");
      console.error("Error signing up:", error);
    }
  });

  // Initialize app
  fetchActivities();
});
