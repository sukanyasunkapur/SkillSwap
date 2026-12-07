
const API_URL = "http://localhost:8000/api";

const token = localStorage.getItem("token");

if (!token) {
    window.location.href = "login.html";
}

// =================================
// API REQUEST HELPER
// =================================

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


// =================================
// SELECT HTML ELEMENTS
// =================================

const skillSelect = document.getElementById("skillSelect");
const skillType = document.getElementById("skillType");
const addSkillForm = document.getElementById("addSkillForm");
const mySkillsList = document.getElementById("mySkillsList");
const skillMessage = document.getElementById("skillMessage");

const newSkillName = document.getElementById("newSkillName");
const newSkillCategory = document.getElementById("newSkillCategory");
const createSkillBtn = document.getElementById("createSkillBtn");
const createSkillMessage = document.getElementById("createSkillMessage");


// =================================
// 1. LOAD AVAILABLE SKILLS
// =================================

async function loadAvailableSkills() {
    try {
        const skills = await apiRequest("/skills");

        skillSelect.innerHTML = `
            <option value="">Select a skill</option>
        `;

        skills.forEach(skill => {
            const option = document.createElement("option");

            option.value = skill.id;
            option.textContent = `${skill.name} (${skill.category})`;

            skillSelect.appendChild(option);
        });

    } catch (error) {
        skillSelect.innerHTML = `
            <option value="">Failed to load skills</option>
        `;

        console.error(error.message);
    }
}


// =================================
// 2. CREATE NEW SKILL
// =================================

async function createNewSkill() {
    const name = newSkillName.value.trim();
    const category = newSkillCategory.value;

    createSkillMessage.textContent = "";

    if (!name || !category) {
        createSkillMessage.textContent =
            "Please enter a skill name and select a category.";

        return;
    }

    try {
        createSkillBtn.disabled = true;
        createSkillBtn.textContent = "Creating...";

        const result = await apiRequest("/skills", {
            method: "POST",
            body: JSON.stringify({
                name: name,
                category: category
            })
        });

        createSkillMessage.textContent = result.message;
        createSkillMessage.style.color = "green";

        // Refresh dropdown
        await loadAvailableSkills();

        // Automatically select newly created skill
        skillSelect.value = result.skill.id;

        // Clear input
        newSkillName.value = "";
        newSkillCategory.value = "";

    } catch (error) {
        createSkillMessage.textContent = error.message;
        createSkillMessage.style.color = "red";

    } finally {
        createSkillBtn.disabled = false;
        createSkillBtn.textContent = "Create New Skill";
    }
}

createSkillBtn.addEventListener("click", createNewSkill);


// =================================
// 3. LOAD USER'S SKILLS
// =================================

async function loadMySkills() {
    try {
        const skills = await apiRequest("/skills/my-skills");

        displayMySkills(skills);

    } catch (error) {
        mySkillsList.textContent = error.message;
    }
}


// =================================
// 4. DISPLAY USER'S SKILLS
// =================================

function displayMySkills(skills) {
    mySkillsList.innerHTML = "";

    const teachSkills = skills.filter(
        skill => skill.skill_type === "teach"
    );

    const learnSkills = skills.filter(
        skill => skill.skill_type === "learn"
    );

    createSkillSection("Skills I Can Teach", teachSkills);
    createSkillSection("Skills I Want to Learn", learnSkills);
}


// =================================
// 5. CREATE SKILL SECTION
// =================================

function createSkillSection(title, skills) {
    const section = document.createElement("div");
    section.className = "my-skill-section";

    const heading = document.createElement("h3");
    heading.textContent = title;

    section.appendChild(heading);

    if (skills.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.textContent = "No skills added yet.";

        section.appendChild(emptyMessage);
    }

    skills.forEach(skill => {
        const card = document.createElement("div");
        card.className = "my-skill-item";

        const info = document.createElement("div");

        const name = document.createElement("h4");
        name.textContent = skill.name;

        const category = document.createElement("p");
        category.textContent = skill.category;

        info.appendChild(name);
        info.appendChild(category);

        const removeButton = document.createElement("button");
        removeButton.textContent = "Remove";

        removeButton.addEventListener("click", () => {
            removeSkill(skill.id);
        });

        card.appendChild(info);
        card.appendChild(removeButton);

        section.appendChild(card);
    });

    mySkillsList.appendChild(section);
}


// =================================
// 6. ADD SKILL TO USER PROFILE
// =================================

addSkillForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const selectedSkill = skillSelect.value;
    const selectedType = skillType.value;

    skillMessage.textContent = "";

    if (!selectedSkill || !selectedType) {
        skillMessage.textContent = "Please select a skill and type.";
        return;
    }

    try {
        const result = await apiRequest("/skills/my-skills", {
            method: "POST",
            body: JSON.stringify({
                skill_id: Number(selectedSkill),
                skill_type: selectedType
            })
        });

        skillMessage.textContent = result.message;
        skillMessage.style.color = "green";

        addSkillForm.reset();

        await loadMySkills();

    } catch (error) {
        skillMessage.textContent = error.message;
        skillMessage.style.color = "red";
    }
});


// =================================
// 7. REMOVE SKILL
// =================================

async function removeSkill(id) {
    const confirmDelete = confirm(
        "Are you sure you want to remove this skill?"
    );

    if (!confirmDelete) return;

    try {
        const result = await apiRequest(`/skills/my-skills/${id}`, {
            method: "DELETE"
        });

        alert(result.message);

        await loadMySkills();

    } catch (error) {
        alert(error.message);
    }
}


// =================================
// 8. INITIALIZE PAGE
// =================================

async function initializePage() {
    await Promise.all([
        loadAvailableSkills(),
        loadMySkills()
    ]);
}

initializePage();
