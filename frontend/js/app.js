
const API_URL = "http://localhost:8000/api";

let currentUserId = null;
let sentRequests = [];
let myConnections = [];

// Get the authentication token
function getToken() {
    return localStorage.getItem("token");
}

// Common API request function
async function apiRequest(endpoint, options = {}) {
    const token = getToken();

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token && { Authorization: `Bearer ${token}` }),
            ...options.headers
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
    }

    return data;
}

// -------------------- LOAD SKILLS --------------------

async function loadSkills() {
    try {
        const skills = await apiRequest("/skills");
        displaySkills(skills);
    } catch (error) {
        console.error("Error loading skills:", error);
    }
}

// Display skill cards
function displaySkills(skills) {
    const skillContainer = document.getElementById("skillContainer");

    if (!skillContainer) return;

    skillContainer.innerHTML = "";

    if (!skills || skills.length === 0) {
        skillContainer.innerHTML = "<p>No skills available yet.</p>";
        return;
    }

    skills.forEach(skill => {
        const card = document.createElement("div");
        card.className = "skill-card";

        card.innerHTML = `
            <h3>${escapeHTML(skill.name)}</h3>
            <p>${escapeHTML(skill.category)}</p>
        `;

        skillContainer.appendChild(card);
    });
}

// Search and category filtering
function filterSkills() {
    const searchInput = document.getElementById("skillSearch");
    const categoryFilter = document.getElementById("categoryFilter");

    if (!searchInput || !categoryFilter) return;

    const searchValue = searchInput.value.toLowerCase();
    const selectedCategory = categoryFilter.value;

    const cards = document.querySelectorAll(".skill-card");

    let visibleCount = 0;

    cards.forEach(card => {
        const skillName = card.querySelector("h3")?.textContent.toLowerCase() || "";
        const skillCategory = card.querySelector("p")?.textContent || "";

        const matchesSearch = skillName.includes(searchValue);
        const matchesCategory =
            selectedCategory === "all" ||
            selectedCategory === "" ||
            skillCategory === selectedCategory;

        if (matchesSearch && matchesCategory) {
            card.style.display = "";
            visibleCount++;
        } else {
            card.style.display = "none";
        }
    });

    const noResults = document.getElementById("noResults");

    if (noResults) {
        noResults.style.display = visibleCount === 0 ? "block" : "none";
    }
}

// -------------------- LOAD LEARNERS --------------------

async function loadLearners() {
    try {
        const learners = await apiRequest("/skills/learners");
        displayLearners(learners);
    } catch (error) {
        console.error("Error loading learners:", error);

        const learnerContainer = document.getElementById("learnerContainer");

        if (learnerContainer) {
            learnerContainer.innerHTML =
                "<p>Unable to load learner profiles.</p>";
        }
    }
}

// Create skill sections
function createSkillSection(title, skills) {
    const section = document.createElement("div");
    section.className = "learner-skills";

    const heading = document.createElement("h4");
    heading.textContent = title;

    section.appendChild(heading);

    if (!skills || skills.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.textContent = "No skills added yet.";
        section.appendChild(emptyMessage);
        return section;
    }

    skills.forEach(skill => {
        const skillItem = document.createElement("span");
        skillItem.className = "skill-tag";
        skillItem.textContent = skill.name;
        section.appendChild(skillItem);
    });

    return section;
}

// Display learner profiles, ratings and reviews
function displayLearners(learners) {
    const learnerContainer = document.getElementById("learnerContainer");

    if (!learnerContainer) return;

    learnerContainer.innerHTML = "";

    const otherLearners = learners.filter(
        learner => learner.id !== currentUserId
    );

    if (otherLearners.length === 0) {
        learnerContainer.innerHTML = "<p>No other learners available yet.</p>";
        return;
    }

    otherLearners.forEach(learner => {
        const card = document.createElement("div");
        card.className = "learner-card";

        // Learner name and profile
        const header = document.createElement("div");
        header.className = "learner-header";

        const name = document.createElement("h3");
        name.textContent = learner.name;

        const email = document.createElement("p");
        email.textContent = learner.email;

        header.appendChild(name);
        header.appendChild(email);

        // Skills
        const skills = learner.skills || [];

        const teaches = skills.filter(
            skill => skill.skill_type === "teach"
        );

        const learns = skills.filter(
            skill => skill.skill_type === "learn"
        );

        const teachesSection = createSkillSection("Can Teach", teaches);
        const learnsSection = createSkillSection("Wants to Learn", learns);

        // Ratings
        const ratingSection = document.createElement("div");
        ratingSection.className = "learner-rating";

        const averageRating = Number(learner.average_rating || 0);
        const totalReviews = Number(learner.total_reviews || 0);

        const ratingText = document.createElement("p");

        if (totalReviews > 0) {
            ratingText.textContent =
                `⭐ ${averageRating.toFixed(1)}/5 (${totalReviews} ` +
                `${totalReviews === 1 ? "review" : "reviews"})`;
        } else {
            ratingText.textContent = "⭐ No ratings yet";
        }

        ratingSection.appendChild(ratingText);

        // Latest review
        const reviews = learner.reviews || [];
        const latestReview = reviews[0];

        if (latestReview) {
            const reviewCard = document.createElement("div");
            reviewCard.className = "learner-review";

            const feedback = document.createElement("p");
            feedback.textContent = latestReview.feedback
                ? `"${latestReview.feedback}"`
                : "No written feedback.";

            const reviewer = document.createElement("small");
            reviewer.textContent =
                `Reviewed by ${latestReview.reviewer_name}`;

            reviewCard.appendChild(feedback);
            reviewCard.appendChild(reviewer);

            ratingSection.appendChild(reviewCard);
        }

        // Connection button
        const button = document.createElement("button");
        button.className = "connect-btn";

        const acceptedConnection = myConnections.find(
            connection => connection.user_id === learner.id
        );

        const pendingRequest = sentRequests.find(
            request =>
                request.receiver_id === learner.id &&
                request.status === "pending"
        );

        if (acceptedConnection) {
            button.textContent = "Connected";
            button.disabled = true;
        } else if (pendingRequest) {
            button.textContent = "Request Sent";
            button.disabled = true;
        } else {
            button.textContent = "Connect";

            button.addEventListener("click", async () => {
                await sendConnectionRequest(learner.id, button);
            });
        }

        // Add everything to the learner card
        card.appendChild(header);
        card.appendChild(ratingSection);
        card.appendChild(teachesSection);
        card.appendChild(learnsSection);
        card.appendChild(button);

        learnerContainer.appendChild(card);
    });
}

// -------------------- CONNECTION REQUESTS --------------------

async function sendConnectionRequest(receiverId, button) {
    try {
        button.disabled = true;
        button.textContent = "Sending...";

        await apiRequest("/connections", {
            method: "POST",
            body: JSON.stringify({
                receiver_id: receiverId
            })
        });

        alert("Connection request sent successfully!");

        await Promise.all([
            loadSentRequests(),
            loadMyConnections()
        ]);

        await loadLearners();

    } catch (error) {
        alert(error.message);
        button.disabled = false;
        button.textContent = "Connect";
    }
}

// Load sent requests
async function loadSentRequests() {
    if (!getToken()) return;

    try {
        sentRequests = await apiRequest("/connections/sent");
    } catch (error) {
        console.error("Error loading sent requests:", error);
        sentRequests = [];
    }
}

// Load accepted connections
async function loadMyConnections() {
    if (!getToken()) return;

    try {
        myConnections = await apiRequest("/connections/my-connections");
    } catch (error) {
        console.error("Error loading connections:", error);
        myConnections = [];
    }
}

// Load incoming requests
async function loadIncomingRequests() {
    if (!getToken()) return;

    try {
        const requests = await apiRequest("/connections/received");

        const pendingRequests = requests.filter(
            request => request.status === "pending"
        );

        displayRequests(pendingRequests);

    } catch (error) {
        console.error("Error loading incoming requests:", error);
    }
}

// Display incoming requests
function displayRequests(requests) {
    const requestContainer = document.getElementById("requestContainer");
    const emptyRequests = document.getElementById("emptyRequests");

    if (!requestContainer) return;

    requestContainer.innerHTML = "";

    if (!requests || requests.length === 0) {
        if (emptyRequests) {
            emptyRequests.style.display = "block";
        }
        return;
    }

    if (emptyRequests) {
        emptyRequests.style.display = "none";
    }

    requests.forEach(request => {
        const card = document.createElement("div");
        card.className = "request-card";

        const senderName = document.createElement("h3");
        senderName.textContent = request.sender_name;

        const senderEmail = document.createElement("p");
        senderEmail.textContent = request.sender_email;

        const acceptButton = document.createElement("button");
        acceptButton.textContent = "Accept";
        acceptButton.className = "accept-btn";

        const rejectButton = document.createElement("button");
        rejectButton.textContent = "Reject";
        rejectButton.className = "reject-btn";

        acceptButton.addEventListener("click", () => {
            handleRequest(request.id, "accepted");
        });

        rejectButton.addEventListener("click", () => {
            handleRequest(request.id, "rejected");
        });

        card.appendChild(senderName);
        card.appendChild(senderEmail);
        card.appendChild(acceptButton);
        card.appendChild(rejectButton);

        requestContainer.appendChild(card);
    });
}

// Accept or reject an incoming request
async function handleRequest(requestId, status) {
    try {
        await apiRequest(`/connections/${requestId}`, {
            method: "PATCH",
            body: JSON.stringify({ status })
        });

        alert(
            status === "accepted"
                ? "Connection request accepted!"
                : "Connection request rejected."
        );

        await Promise.all([
            loadIncomingRequests(),
            loadSentRequests(),
            loadMyConnections()
        ]);

        await loadLearners();

    } catch (error) {
        alert(error.message);
    }
}

// -------------------- AUTHENTICATION --------------------

async function checkLogin() {
    const token = getToken();

    const authArea = document.getElementById("authArea");

    if (!token) {
        if (authArea) {
            authArea.innerHTML = `
                <a href="login.html">Login</a>
                <a href="register.html">Register</a>
            `;
        }

        return;
    }

    try {
        const data = await apiRequest("/users/profile");

        const user = data.user || data;
        currentUserId = Number(user.id);

        localStorage.setItem("user", JSON.stringify(user));

        if (authArea) {
            authArea.innerHTML = `
                <span>Welcome, ${escapeHTML(user.name)}</span>
                <button id="logoutButton">Logout</button>
            `;
        }

        const logoutButton = document.getElementById("logoutButton");

        if (logoutButton) {
            logoutButton.addEventListener("click", logout);
        }

        await Promise.all([
            loadSentRequests(),
            loadMyConnections()
        ]);

        await loadLearners();
        await loadIncomingRequests();

    } catch (error) {
        console.error("Login verification failed:", error);

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        currentUserId = null;
        sentRequests = [];
        myConnections = [];

        if (authArea) {
            authArea.innerHTML = `
                <a href="login.html">Login</a>
                <a href="register.html">Register</a>
            `;
        }

        await loadLearners();
    }
}

// Logout
function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    currentUserId = null;
    sentRequests = [];
    myConnections = [];

    window.location.href = "index.html";
}

// -------------------- HTML SAFETY --------------------

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const characters = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return characters[character];
    });
}

// -------------------- INITIALIZE --------------------

document.addEventListener("DOMContentLoaded", async () => {
    const skillSearch = document.getElementById("skillSearch");
    const categoryFilter = document.getElementById("categoryFilter");

    if (skillSearch) {
        skillSearch.addEventListener("input", filterSkills);
    }

    if (categoryFilter) {
        categoryFilter.addEventListener("change", filterSkills);
    }

    await loadSkills();
    await loadLearners();
    await checkLogin();
});
