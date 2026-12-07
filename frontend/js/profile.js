
const API_URL = "http://localhost:8000/api";

const token = localStorage.getItem("token");


// Check authentication
if (!token) {
    alert("Please login first!");
    window.location.href = "login.html";
}


// Reusable API function
async function apiRequest(endpoint, options = {}) {

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,

        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
    }

    return data;
}


// Load existing profile information
async function loadProfile() {

    try {

        const user = await apiRequest("/users/profile");

        document.getElementById("name").value = user.name;
        document.getElementById("email").value = user.email;

    } catch (error) {

        console.error("Profile loading error:", error);

        document.getElementById("profileMessage").textContent =
            error.message;

    }
}


// Update profile information
document.getElementById("profileForm").addEventListener(
    "submit",
    async (event) => {

        event.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();

        const message = document.getElementById("profileMessage");
        const button = document.getElementById("updateProfileBtn");

        if (!name || !email) {
            message.textContent = "Please fill in all fields.";
            message.style.color = "red";
            return;
        }

        try {

            button.disabled = true;
            button.textContent = "Saving...";

            const data = await apiRequest("/users/profile", {
                method: "PATCH",

                body: JSON.stringify({
                    name,
                    email
                })
            });

            message.textContent =
                data.message || "Profile updated successfully!";

            message.style.color = "green";

            // Update locally stored user information
            const storedUser = JSON.parse(
                localStorage.getItem("user") || "{}"
            );

            storedUser.name = name;
            storedUser.email = email;

            localStorage.setItem("user", JSON.stringify(storedUser));

        } catch (error) {

            message.textContent = error.message;
            message.style.color = "red";

        } finally {

            button.disabled = false;
            button.textContent = "Save Changes";

        }
    }
);


// Change password
document.getElementById("passwordForm").addEventListener(
    "submit",
    async (event) => {

        event.preventDefault();

        const currentPassword =
            document.getElementById("currentPassword").value;

        const newPassword =
            document.getElementById("newPassword").value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        const message = document.getElementById("passwordMessage");
        const button = document.getElementById("changePasswordBtn");

        if (newPassword.length < 8) {
            message.textContent =
                "New password must contain at least 8 characters.";
            message.style.color = "red";
            return;
        }

        if (newPassword !== confirmPassword) {
            message.textContent = "New passwords do not match.";
            message.style.color = "red";
            return;
        }

        if (currentPassword === newPassword) {
            message.textContent =
                "New password must be different from the current password.";
            message.style.color = "red";
            return;
        }

        try {

            button.disabled = true;
            button.textContent = "Updating...";

            const data = await apiRequest("/auth/change-password", {
                method: "PATCH",

                body: JSON.stringify({
                    currentPassword,
                    newPassword
                })
            });

            message.textContent =
                data.message || "Password changed successfully!";

            message.style.color = "green";

            document.getElementById("passwordForm").reset();

        } catch (error) {

            message.textContent = error.message;
            message.style.color = "red";

        } finally {

            button.disabled = false;
            button.textContent = "Change Password";

        }
    }
);


// Load profile information
if (token) {
    loadProfile();
}


// Load Reviews and Ratings
async function loadReviews() {

    const user = JSON.parse(
        localStorage.getItem("user") || "{}"
    );

    const averageElement =
        document.getElementById("profileAverageRating");

    const totalElement =
        document.getElementById("profileTotalReviews");

    const container =
        document.getElementById("profileReviewsContainer");

    if (!user.id) {
        container.textContent = "Unable to identify your account.";
        return;
    }

    try {

        // Fetch rating summary
        const summary = await apiRequest(
            `/reviews/user/${user.id}/summary`
        );

        if (Number(summary.total_reviews) === 0) {

            averageElement.textContent = "No ratings";
            totalElement.textContent = "No reviews yet";

        } else {

            averageElement.textContent =
                `⭐ ${summary.average_rating} / 5`;

            totalElement.textContent =
                `${summary.total_reviews} reviews`;

        }


        // Fetch individual reviews
        const reviews = await apiRequest(
            `/reviews/user/${user.id}`
        );

        container.innerHTML = "";

        if (reviews.length === 0) {

            container.textContent =
                "No reviews yet. Your learning journey starts here!";

            return;
        }


        // Display each review
        reviews.forEach(review => {

            const card = document.createElement("div");
            card.className = "review-card";


            // Reviewer name
            const reviewer = document.createElement("h3");
            reviewer.textContent = review.reviewer_name;


            // Star rating
            const rating = document.createElement("p");
            rating.className = "review-stars";

            rating.textContent =
                "★".repeat(Number(review.rating)) +
                "☆".repeat(5 - Number(review.rating));


            // Written feedback
            const feedback = document.createElement("p");

            feedback.textContent =
                review.feedback || "No written feedback.";


            // Review date
            const date = document.createElement("small");

            date.textContent = new Date(
                review.created_at
            ).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric"
            });


            // Add elements to card
            card.append(
                reviewer,
                rating,
                feedback,
                date
            );

            container.appendChild(card);

        });

    } catch (error) {

        console.error("Reviews loading error:", error);

        container.textContent =
            "Unable to load reviews.";

    }
}


// Load reviews when page opens
if (token) {
    loadReviews();
}
