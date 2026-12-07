const API_URL = "http://localhost:8000/api";
const token = localStorage.getItem("token");

// =================================
// 1. CHECK AUTHENTICATION
// =================================

if (!token) {
    alert("Please login first!");
    window.location.href = "login.html";
}

// =================================
// 2. REUSABLE API FUNCTION
// =================================

async function fetchData(endpoint) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Failed to fetch data");
    }

    return data;
}

// =================================
// 3. LOAD USER PROFILE
// =================================

async function loadProfile() {
    try {
        const data = await fetchData("/users/profile");
        const user = data.user;

        document.getElementById("welcomeMessage").textContent =
            `Welcome back, ${user.name}!`;

        document.getElementById("profileName").textContent = user.name;
        document.getElementById("profileEmail").textContent = user.email;
        document.getElementById("dashboardUser").textContent = user.name;

    } catch (error) {
        console.error("Profile error:", error);
    }
}

// =================================
// 4. LOAD USER'S SKILLS
// =================================

async function loadMySkills() {
    const container = document.getElementById("mySkillsContainer");

    try {
        const skills = await fetchData("/skills/my-skills");

        document.getElementById("skillsCount").textContent =
            skills.length;

        container.innerHTML = "";

        if (skills.length === 0) {
            container.textContent =
                "You haven't added any skills yet.";
            return;
        }

        skills.forEach(skill => {
            const card = document.createElement("div");
            card.className = "my-skill-card";

            const name = document.createElement("h3");
            name.textContent = skill.name;

            const category = document.createElement("p");
            category.textContent = skill.category;

            const type = document.createElement("span");
            type.textContent =
                skill.skill_type === "teach"
                    ? "I can teach"
                    : "I want to learn";

            card.append(name, category, type);
            container.appendChild(card);
        });

    } catch (error) {
        console.error("Skills error:", error);
        container.textContent = "Unable to load your skills.";
    }
}

// =================================
// 5. LOAD ACCEPTED CONNECTIONS
// =================================

async function loadConnections() {
    const container = document.getElementById("connectionsContainer");

    try {
        const connections = await fetchData(
            "/connections/my-connections"
        );

        document.getElementById("connectionsCount").textContent =
            connections.length;

        container.innerHTML = "";

        if (connections.length === 0) {
            container.textContent =
                "You don't have any connections yet.";
            return;
        }

        connections.forEach(connection => {
            const card = document.createElement("div");
            card.className = "dashboard-connection-card";

            const name = document.createElement("h3");
            name.textContent = connection.name;

            const email = document.createElement("p");
            email.textContent = connection.email;

            const messageLink = document.createElement("a");
            messageLink.href = "chat.html";
            messageLink.textContent = "Send Message";

            card.append(name, email, messageLink);
            container.appendChild(card);
        });

    } catch (error) {
        console.error("Connections error:", error);
        container.textContent = "Unable to load connections.";
    }
}

// =================================
// 6. LOAD CONNECTIONS INTO DROPDOWN
// =================================

async function loadConnectionOptions() {
    const select = document.getElementById("connectionSelect");

    if (!select) return;

    try {
        const connections = await fetchData(
            "/connections/my-connections"
        );

        select.innerHTML = "";

        const defaultOption = document.createElement("option");
        defaultOption.value = "";
        defaultOption.textContent = "Choose a connection";
        select.appendChild(defaultOption);

        if (connections.length === 0) {
            defaultOption.textContent =
                "No accepted connections available";
            return;
        }

        connections.forEach(connection => {
            const option = document.createElement("option");

            option.value = connection.connection_id;
            option.textContent = connection.name;

            select.appendChild(option);
        });

    } catch (error) {
        console.error("Connection dropdown error:", error);
        select.innerHTML =
            '<option value="">Unable to load connections</option>';
    }
}

// =================================
// 7. SCHEDULE A LEARNING SESSION
// =================================

function setupSessionForm() {
    const form = document.getElementById("sessionForm");

    if (!form) return;

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const connectionId =
            document.getElementById("connectionSelect").value;

        const title =
            document.getElementById("sessionTitle").value.trim();

        const description =
            document.getElementById("sessionDescription").value.trim();

        const scheduledAt =
            document.getElementById("sessionDate").value;

        const duration =
            Number(document.getElementById("sessionDuration").value);

        if (!connectionId || !title || !scheduledAt) {
            alert("Please fill in all required fields.");
            return;
        }

        if (new Date(scheduledAt) <= new Date()) {
            alert("Please select a future date and time.");
            return;
        }

        if (!Number.isInteger(duration) || duration < 1 || duration > 480) {
            alert("Duration must be between 1 and 480 minutes.");
            return;
        }

        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        try {
            submitButton.disabled = true;
            submitButton.textContent = "Scheduling...";

            const response = await fetch(`${API_URL}/sessions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    connection_id: Number(connectionId),
                    title,
                    description,
                    scheduled_at: new Date(scheduledAt).toISOString(),
                    duration
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to schedule session"
                );
            }

            alert("Learning session scheduled successfully!");

            form.reset();

            document.getElementById("sessionDuration").value = 60;

            await loadSessions();

        } catch (error) {
            console.error("Schedule session error:", error);
            alert(error.message);

        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Schedule Session";
        }
    });
}

// =================================
// 8. UPDATE SESSION STATUS
// =================================

async function updateSessionStatus(sessionId, status) {
    const action =
        status === "completed" ? "complete" : "cancel";

    if (!confirm(`Are you sure you want to ${action} this session?`)) {
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/sessions/${sessionId}/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ status })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to update session");
        }

        alert(data.message || "Session updated successfully!");

        await loadSessions();

    } catch (error) {
        console.error("Session update error:", error);
        alert(error.message);
    }
}

// =================================
// 9. EDIT / RESCHEDULE SESSION
// =================================

async function editSession(session, card) {

    if (card.querySelector(".session-edit-form")) {
        return;
    }

    const form = document.createElement("form");
    form.className = "session-edit-form";

    // Convert UTC date to local datetime format
    const localDate = new Date(session.scheduled_at);

    const localDateValue = new Date(
        localDate.getTime() -
        localDate.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);

    form.innerHTML = `
        <h4>Edit Learning Session</h4>

        <label>Session Title</label>
        <input type="text" id="editTitle" required>

        <label>Description</label>
        <textarea id="editDescription" rows="3"></textarea>

        <label>Date and Time</label>
        <input type="datetime-local" id="editDate" required>

        <label>Duration (minutes)</label>
        <input type="number" id="editDuration"
               min="1" max="480" required>

        <button type="submit">Save Changes</button>

        <button type="button" class="edit-cancel-btn">
            Close
        </button>
    `;

    form.querySelector("#editTitle").value = session.title;

    form.querySelector("#editDescription").value =
        session.description || "";

    form.querySelector("#editDate").value = localDateValue;

    form.querySelector("#editDuration").value = session.duration;

    card.appendChild(form);

    // Close edit form
    form.querySelector(".edit-cancel-btn").addEventListener(
        "click",
        () => form.remove()
    );

    // Save edited session
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const title =
            form.querySelector("#editTitle").value.trim();

        const description =
            form.querySelector("#editDescription").value.trim();

        const scheduledAt =
            form.querySelector("#editDate").value;

        const duration =
            Number(form.querySelector("#editDuration").value);

        if (!title || !scheduledAt) {
            alert("Please fill in all required fields.");
            return;
        }

        if (new Date(scheduledAt) <= new Date()) {
            alert("Please select a future date and time.");
            return;
        }

        if (!Number.isInteger(duration) || duration < 1 || duration > 480) {
            alert("Duration must be between 1 and 480 minutes.");
            return;
        }

        const saveButton = form.querySelector(
            'button[type="submit"]'
        );

        try {
            saveButton.disabled = true;
            saveButton.textContent = "Saving...";

            const response = await fetch(
                `${API_URL}/sessions/${session.session_id}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        title,
                        description,
                        scheduled_at: new Date(
                            scheduledAt
                        ).toISOString(),
                        duration
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to edit session"
                );
            }

            alert("Learning session updated successfully!");

            await loadSessions();

        } catch (error) {
            console.error("Edit session error:", error);
            alert(error.message);

            saveButton.disabled = false;
            saveButton.textContent = "Save Changes";
        }
    });
}

// =================================
// 10. LOAD ALL SESSION CATEGORIES
// =================================

async function loadSessions() {
    const upcomingContainer =
        document.getElementById("sessionsContainer");

    const completedContainer =
        document.getElementById("completedSessionsContainer");

    const cancelledContainer =
        document.getElementById("cancelledSessionsContainer");

    try {
        const sessions = await fetchData("/sessions");

        // Separate sessions based on status
        const upcomingSessions = sessions.filter(session =>
            session.status === "scheduled" &&
            new Date(session.scheduled_at) > new Date()
        );

        const completedSessions = sessions.filter(session =>
            session.status === "completed"
        );

        const cancelledSessions = sessions.filter(session =>
            session.status === "cancelled"
        );

        // Update dashboard count
        document.getElementById("sessionsCount").textContent =
            upcomingSessions.length;

        // =================================
        // UPCOMING SESSIONS
        // =================================

        upcomingContainer.innerHTML = "";

        if (upcomingSessions.length === 0) {
            upcomingContainer.textContent =
                "No upcoming sessions scheduled.";
        } else {

            upcomingSessions.forEach(session => {

                const card = document.createElement("div");
                card.className = "dashboard-session-card";

                const title = document.createElement("h3");
                title.textContent = session.title;

                const date = document.createElement("p");
                date.textContent = new Date(
                    session.scheduled_at
                ).toLocaleString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                });

                const duration = document.createElement("p");
                duration.textContent =
                    `Duration: ${session.duration} minutes`;

                const partner = document.createElement("p");
                partner.textContent =
                    `Learning partner: ${session.connected_user}`;

                // EDIT BUTTON
                const editButton =
                    document.createElement("button");

                editButton.textContent = "Edit Session";
                editButton.className = "session-edit-btn";

                editButton.addEventListener("click", () => {
                    editSession(session, card);
                });

                // COMPLETE BUTTON
                const completeButton =
                    document.createElement("button");

                completeButton.textContent = "Mark Completed";
                completeButton.className = "session-complete-btn";

                completeButton.addEventListener("click", () => {
                    updateSessionStatus(
                        session.session_id,
                        "completed"
                    );
                });

                // CANCEL BUTTON
                const cancelButton =
                    document.createElement("button");

                cancelButton.textContent = "Cancel Session";
                cancelButton.className = "session-cancel-btn";

                cancelButton.addEventListener("click", () => {
                    updateSessionStatus(
                        session.session_id,
                        "cancelled"
                    );
                });

                card.append(
                    title,
                    partner,
                    date,
                    duration,
                    editButton,
                    completeButton,
                    cancelButton
                );

                upcomingContainer.appendChild(card);
            });
        }

        // =================================
        // COMPLETED SESSIONS
        // =================================

        completedContainer.innerHTML = "";

        if (completedSessions.length === 0) {
            completedContainer.textContent =
                "No completed sessions yet.";
        } else {

            for (const session of completedSessions) {

                const card = document.createElement("div");
                card.className = "dashboard-session-card";

                const title = document.createElement("h3");
                title.textContent = session.title;

                const partner = document.createElement("p");
                partner.textContent =
                    `Learning partner: ${session.connected_user}`;

                const status = document.createElement("span");
                status.textContent = "Completed";
                status.className = "session-status-completed";

                // Add the basic session details first
                card.append(
                    title,
                    partner,
                    status
                );

                // Handle each review-status request separately
                try {
                    const reviewStatus = await fetchData(
                        `/reviews/session/${session.session_id}/status`
                    );

                    if (reviewStatus.has_reviewed) {

                        const reviewedBadge =
                            document.createElement("span");

                        reviewedBadge.textContent = "✓ Reviewed";
                        reviewedBadge.className = "reviewed-badge";

                        card.appendChild(reviewedBadge);

                    } else {

                        const reviewButton =
                            document.createElement("button");

                        reviewButton.textContent = "Give Review";
                        reviewButton.className = "session-complete-btn";

                        reviewButton.addEventListener("click", () => {
                            openReviewForm(session);
                        });

                        card.appendChild(reviewButton);
                    }

                } catch (error) {

                    console.error(
                        `Review status error for session ${session.session_id}:`,
                        error
                    );

                    // Keep the session visible even if review status fails
                    const reviewButton =
                        document.createElement("button");

                    reviewButton.textContent = "Give Review";
                    reviewButton.className = "session-complete-btn";

                    reviewButton.addEventListener("click", () => {
                        openReviewForm(session);
                    });

                    card.appendChild(reviewButton);
                }

                completedContainer.appendChild(card);
            }
        }

        // =================================
        // CANCELLED SESSIONS
        // =================================

        if (cancelledContainer) {

            cancelledContainer.innerHTML = "";

            if (cancelledSessions.length === 0) {
                cancelledContainer.textContent =
                    "No cancelled sessions yet.";
            } else {

                cancelledSessions.forEach(session => {

                    const card = document.createElement("div");
                    card.className = "dashboard-session-card";

                    const title = document.createElement("h3");
                    title.textContent = session.title;

                    const partner = document.createElement("p");
                    partner.textContent =
                        `Learning partner: ${session.connected_user}`;

                    const date = document.createElement("p");
                    date.textContent = new Date(
                        session.scheduled_at
                    ).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit"
                    });

                    const duration = document.createElement("p");
                    duration.textContent =
                        `Duration: ${session.duration} minutes`;

                    const status = document.createElement("span");
                    status.textContent = "Cancelled";
                    status.className = "session-status-cancelled";

                    card.append(
                        title,
                        partner,
                        date,
                        duration,
                        status
                    );

                    cancelledContainer.appendChild(card);
                });
            }
        }

    } catch (error) {
        console.error("Sessions error:", error);

        upcomingContainer.textContent =
            "Unable to load upcoming sessions.";

        completedContainer.textContent =
            "Unable to load completed sessions.";

        if (cancelledContainer) {
            cancelledContainer.textContent =
                "Unable to load cancelled sessions.";
        }
    }
}

// =================================
// 11. OPEN REVIEW FORM
// =================================

function openReviewForm(session) {

    const existingForm =
        document.getElementById("reviewFormContainer");

    if (existingForm) {
        existingForm.remove();
    }

    const container = document.createElement("div");
    container.id = "reviewFormContainer";
    container.className = "review-form-container";

    const heading = document.createElement("h3");
    heading.textContent = "Review your learning partner";

    const sessionInfo = document.createElement("p");
    sessionInfo.textContent = `Session: ${session.title}`;

    const partnerInfo = document.createElement("p");
    partnerInfo.textContent = `Partner: ${session.connected_user}`;

    const form = document.createElement("form");
    form.id = "reviewForm";

    const ratingLabel = document.createElement("label");
    ratingLabel.htmlFor = "reviewRating";
    ratingLabel.textContent = "Your Rating";

    const ratingSelect = document.createElement("select");
    ratingSelect.id = "reviewRating";
    ratingSelect.required = true;

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "Select rating";
    ratingSelect.appendChild(defaultOption);

    const ratingOptions = [
        ["5", "⭐⭐⭐⭐⭐ - Excellent"],
        ["4", "⭐⭐⭐⭐ - Very Good"],
        ["3", "⭐⭐⭐ - Good"],
        ["2", "⭐⭐ - Fair"],
        ["1", "⭐ - Poor"]
    ];

    ratingOptions.forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        ratingSelect.appendChild(option);
    });

    const feedbackLabel = document.createElement("label");
    feedbackLabel.htmlFor = "reviewFeedback";
    feedbackLabel.textContent = "Your Feedback";

    const feedback = document.createElement("textarea");
    feedback.id = "reviewFeedback";
    feedback.placeholder = "Share your learning experience...";
    feedback.maxLength = 1000;
    feedback.rows = 4;

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.textContent = "Submit Review";
    submitButton.className = "session-complete-btn";

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "Cancel";

    closeButton.addEventListener("click", () => {
        container.remove();
    });

    form.append(
        ratingLabel,
        ratingSelect,
        feedbackLabel,
        feedback,
        submitButton,
        closeButton
    );

    container.append(
        heading,
        sessionInfo,
        partnerInfo,
        form
    );

    document.querySelector(".completed-sessions-section")
        .appendChild(container);

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        await submitReview(
            session.session_id,
            Number(ratingSelect.value),
            feedback.value.trim(),
            submitButton
        );
    });
}

// =================================
// 12. SUBMIT REVIEW
// =================================

async function submitReview(
    sessionId,
    rating,
    feedback,
    submitButton
) {
    try {
        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";

        const response = await fetch(
            `${API_URL}/reviews`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    session_id: sessionId,
                    rating,
                    feedback
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to submit review"
            );
        }

        alert("Review submitted successfully!");

        document.getElementById("reviewFormContainer")?.remove();

        await Promise.all([
            loadRating(),
            loadSessions()
        ]);

    } catch (error) {
        console.error("Review submission error:", error);
        alert(error.message);

        submitButton.disabled = false;
        submitButton.textContent = "Submit Review";
    }
}

// =================================
// 13. LOAD RATINGS
// =================================

async function loadRating() {
    try {
        const user = JSON.parse(localStorage.getItem("user"));

        if (!user || !user.id) {
            throw new Error("User information not found");
        }

        const rating = await fetchData(
            `/reviews/user/${user.id}/summary`
        );

        const ratingElement =
            document.getElementById("ratingCount");

        if (Number(rating.total_reviews) === 0) {
            ratingElement.textContent = "No ratings yet";
        } else {
            ratingElement.textContent =
                `⭐ ${Number(rating.average_rating).toFixed(1)} / 5`;
        }

    } catch (error) {
        console.error("Rating loading error:", error);
        document.getElementById("ratingCount").textContent = "--";
    }
}

// =================================
// 14. LOAD COMPLETE DASHBOARD
// =================================

async function loadDashboard() {
    await Promise.all([
        loadProfile(),
        loadMySkills(),
        loadConnections(),
        loadConnectionOptions(),
        loadSessions(),
        loadRating()
    ]);
}

// =================================
// 15. INITIALIZE DASHBOARD
// =================================

if (token) {
    setupSessionForm();
    loadDashboard();
}