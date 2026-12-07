/* ==========================================================================
   DAILY WORK TRACKER - DUAL-MODE CONTROL ENGINE (LOCALSTORAGE OR SUPABASE CLOUD)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // ----------------------------------------------------------------------
    // 1. SUPABASE DATABASE & AUTH CONFIGURATION
    // ----------------------------------------------------------------------
    // !!! SET YOUR SECURE SUPABASE CREDENTIALS HERE FOR CLOUD SYNC & AUTH !!!
    const SUPABASE_URL = 'https://oxltfsaowyivrlestmun.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im94bHRmc2Fvd3lpdnJsZXN0bXVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQyOTc0MTMsImV4cCI6MjA5OTg3MzQxM30.35JsavPPaqRYRuz2OBnc7814_uO-Nqd5AvwU56HAfZw';

    // Auto-detect mode based on credentials override
    const isSupabaseConfigured =
        SUPABASE_URL &&
        SUPABASE_URL !== 'YOUR_SUPABASE_URL' &&
        SUPABASE_URL.trim() !== '' &&
        SUPABASE_ANON_KEY &&
        SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY' &&
        SUPABASE_ANON_KEY.trim() !== '';

    let supabase = null;
    let currentUserSession = null;

    if (isSupabaseConfigured) {
        try {
            // Initialize Supabase Client SDK
            supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        } catch (e) {
            console.error("Failed to initialize Supabase client:", e);
        }
    }

    // ----------------------------------------------------------------------
    // 2. STATE VARIABLES
    // ----------------------------------------------------------------------
    let tasks = [];
    let currentFilterRange = 'today'; // 'today', 'week', 'month', 'custom'
    let customStartDate = '';
    let customEndDate = '';

    // Table Query Filter State
    let searchQuery = '';
    let typeFilterValue = 'all';
    let statusFilterValue = 'all';

    // Editing tasks tracking
    let editingTaskId = null;

    // Charts references
    let typeChartInstance = null;
    let trendChartInstance = null;

    // Local Storage keys (only active in LocalStorage Mode)
    const LOCAL_STORAGE_KEY = 'taskflow_daily_tasks';

    // ----------------------------------------------------------------------
    // 3. ELEMENT SELECTORS
    // ----------------------------------------------------------------------
    // Auth elements
    const authOverlay = document.getElementById('authOverlay');
    const authForm = document.getElementById('authForm');
    const authEmailInput = document.getElementById('authEmail');
    const authPasswordInput = document.getElementById('authPassword');
    const authMessage = document.getElementById('authMessage');
    const signInBtn = document.getElementById('signInBtn');
    const signUpBtn = document.getElementById('signUpBtn');

    // Dashboard wrapper
    const dashboardWrapper = document.getElementById('dashboardWrapper');

    // Header actions & info
    const currentDateDisplay = document.getElementById('currentDateDisplay');
    const userEmailDisplay = document.getElementById('userEmailDisplay');
    const logoutBtn = document.getElementById('logoutBtn');
    const openPasswordModalBtn = document.getElementById('openPasswordModalBtn');
    const openAddTaskModalBtn = document.getElementById('openAddTaskModalBtn');

    // Password Modal
    const passwordModal = document.getElementById('passwordModal');
    const passwordForm = document.getElementById('passwordForm');
    const newPasswordInput = document.getElementById('newPassword');
    const confirmPasswordInput = document.getElementById('confirmPassword');
    const passwordMessage = document.getElementById('passwordMessage');
    const closePasswordModalBtn = document.getElementById('closePasswordModalBtn');
    const cancelPasswordModalBtn = document.getElementById('cancelPasswordModalBtn');

    // Date Filters
    const dateFilterButtons = document.querySelectorAll('.date-filters .filter-btn');
    const customDatePickerContainer = document.getElementById('customDatePickerContainer');
    const startDateInput = document.getElementById('startDate');
    const endDateInput = document.getElementById('endDate');
    const applyCustomDateBtn = document.getElementById('applyCustomDateBtn');

    // Statistics displays
    const statTotalTasks = document.getElementById('statTotalTasks');
    const statCompletedTasks = document.getElementById('statCompletedTasks');
    const statPendingTasks = document.getElementById('statPendingTasks');
    const statTotalTime = document.getElementById('statTotalTime');
    const statCompletionRate = document.getElementById('statCompletionRate');
    const statPendingRate = document.getElementById('statPendingRate');

    // Chart targets
    const typeDistributionSummary = document.getElementById('typeDistributionSummary');

    // Table targets
    const taskSearchInput = document.getElementById('taskSearchInput');
    const typeFilter = document.getElementById('typeFilter');
    const statusFilter = document.getElementById('statusFilter');
    const clearFiltersBtn = document.getElementById('clearFiltersBtn');
    const taskTableBody = document.getElementById('taskTableBody');
    const emptyState = document.getElementById('emptyState');
    const taskTable = document.getElementById('taskTable');

    // Task Editor Modal
    const taskModal = document.getElementById('taskModal');
    const modalTitle = document.getElementById('modalTitle');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const cancelModalBtn = document.getElementById('cancelModalBtn');
    const taskForm = document.getElementById('taskForm');
    const taskIdInput = document.getElementById('taskId');
    const taskNameInput = document.getElementById('taskName');
    const taskDateInput = document.getElementById('taskDate');
    const taskTypeSelect = document.getElementById('taskType');
    const timeHoursInput = document.getElementById('timeHours');
    const timeMinutesInput = document.getElementById('timeMinutes');

    // Export all tasks to Excel (.xlsx)
    const exportTasksToExcel = () => {
        if (typeof XLSX === 'undefined') {
            alert('Excel library failed to load. Please check your internet connection and try again.');
            return;
        }
        if (!tasks || tasks.length === 0) {
            alert('There are no tasks to export.');
            return;
        }
        const rows = [...tasks]
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .map(t => ({
                'Date': t.date,
                'Task Name': t.name,
                'Type': t.type,
                'Time Taken (minutes)': t.timeTaken,
                'Time Taken': formatMinutesToHoursMinutes(t.timeTaken),
                'Status': t.status
            }));
        const ws = XLSX.utils.json_to_sheet(rows);
        ws['!cols'] = [{ wch: 12 }, { wch: 45 }, { wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 10 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Tasks');
        const today = new Date().toISOString().slice(0, 10);
        XLSX.writeFile(wb, `tasks_${today}.xlsx`);
    };
    const exportExcelBtn = document.getElementById('exportExcelBtn');
    if (exportExcelBtn) exportExcelBtn.addEventListener('click', exportTasksToExcel);

    // Set today's date in header info
    const initHeaderDate = () => {
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        currentDateDisplay.textContent = new Date().toLocaleDateString('en-US', options);
    };

    // ----------------------------------------------------------------------
    // 4. MOCK DATA & REPOSITORY INTERFACE
    // ----------------------------------------------------------------------
    const seedMockTasks = () => {
        const today = new Date();
        const formatDateOffset = (daysOffset) => {
            const d = new Date(today);
            d.setDate(today.getDate() - daysOffset);
            return d.toISOString().split('T')[0];
        };

        return [
            { id: 'seed-1', name: 'OTP Notification Latency Audit', type: 'SMS', timeTaken: 45, date: formatDateOffset(0), status: 'Done' },
            { id: 'seed-2', name: 'Weekly Newsletter Campaign Setup', type: 'Email', timeTaken: 135, date: formatDateOffset(0), status: 'Pending' },
            { id: 'seed-3', name: 'App Store Push Notification Copywriting', type: 'Push', timeTaken: 90, date: formatDateOffset(1), status: 'Done' },
            { id: 'seed-4', name: 'Transactional SMS Flow Re-routing', type: 'SMS', timeTaken: 30, date: formatDateOffset(2), status: 'Done' },
            { id: 'seed-5', name: 'Summer Sale Promotion Blast', type: 'Email', timeTaken: 180, date: formatDateOffset(3), status: 'Done' },
            { id: 'seed-6', name: 'Abandoned Cart Push Trigger Adjustments', type: 'Push', timeTaken: 75, date: formatDateOffset(4), status: 'Done' },
            { id: 'seed-7', name: 'SMS Marketing Regulations Compliance Check', type: 'SMS', timeTaken: 120, date: formatDateOffset(5), status: 'Pending' }
        ];
    };

    // Global Load Tasks (Fetches either from Supabase cloud database or LocalStorage)
    const loadTasksData = async () => {
        if (isSupabaseConfigured && supabase) {
            try {
                const { data, error } = await supabase
                    .from('tasks')
                    .select('*');

                if (error) throw error;

                // Map database columns to app properties
                tasks = (data || []).map(row => ({
                    id: row.id,
                    name: row.name,
                    type: row.type,
                    timeTaken: row.time_taken,
                    date: row.date,
                    status: row.status
                }));
            } catch (e) {
                console.error("Error loading tasks from Supabase:", e);
                showAuthMessage("Error syncing with cloud database. Check table schema.", "error");
            }
        } else {
            // LocalStorage Mode
            const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
            if (stored) {
                try {
                    tasks = JSON.parse(stored);
                } catch (e) {
                    tasks = seedMockTasks();
                    saveTasksData();
                }
            } else {
                tasks = seedMockTasks();
                saveTasksData();
            }
        }
    };

    // Global Save/Sync Tasks data
    const saveTasksData = async () => {
        if (!isSupabaseConfigured) {
            // LocalStorage Mode
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tasks));
        }
    };

    // ----------------------------------------------------------------------
    // 5. SUPABASE AUTHENTICATION LOGIC
    // ----------------------------------------------------------------------
    const handleSignIn = async (email, password) => {
        showAuthMessage("Logging in...", "success");
        try {
            const { data, error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) throw error;
            showAuthMessage("Login successful! Loading dashboard...", "success");
        } catch (e) {
            showAuthMessage(e.message || "Failed to log in. Check credentials.", "error");
        }
    };

    const handleSignUp = async (email, password) => {
        showAuthMessage("Creating user account...", "success");
        try {
            const { data, error } = await supabase.auth.signUp({ email, password });
            if (error) throw error;

            // Check if confirmation email is required
            if (data.user && data.session === null) {
                showAuthMessage("Registration successful! Check your email inbox to verify your account before logging in.", "success");
            } else {
                showAuthMessage("Account registered successfully and logged in!", "success");
            }
        } catch (e) {
            showAuthMessage(e.message || "Failed to register account.", "error");
        }
    };

    const handleSignOut = async () => {
        if (isSupabaseConfigured && supabase) {
            await supabase.auth.signOut();
        }
    };

    const handlePasswordChange = async (newPassword) => {
        showPasswordMessage("Updating password in cloud...", "success");
        try {
            const { data, error } = await supabase.auth.updateUser({ password: newPassword });
            if (error) throw error;
            showPasswordMessage("Password updated successfully!", "success");
            setTimeout(() => {
                closePasswordModal();
            }, 1500);
        } catch (e) {
            showPasswordMessage(e.message || "Failed to update password.", "error");
        }
    };

    // Manage helper status feedback banners
    const showAuthMessage = (msg, type) => {
        authMessage.textContent = msg;
        authMessage.className = `auth-message ${type}`;
        authMessage.style.display = 'block';
    };

    const showPasswordMessage = (msg, type) => {
        passwordMessage.textContent = msg;
        passwordMessage.className = `auth-message ${type}`;
        passwordMessage.style.display = 'block';
    };

    // Supabase Auth State listener
    const initAuthObserver = () => {
        if (!isSupabaseConfigured) {
            // Run in LocalStorage Mode
            authOverlay.style.display = 'none';
            dashboardWrapper.style.display = 'flex';

            // Render Demo Info Badge next to user profile
            userEmailDisplay.parentNode.innerHTML = `
                <i data-lucide="info" class="text-amber"></i>
                <span style="color:#d97706; font-weight:700;">Demo (Local Storage)</span>
            `;
            // Disable password changes
            openPasswordModalBtn.title = "Password change unavailable in LocalStorage demo mode";
            openPasswordModalBtn.disabled = true;
            openPasswordModalBtn.style.opacity = '0.5';
            openPasswordModalBtn.style.cursor = 'not-allowed';

            // Hide logout button
            logoutBtn.style.display = 'none';

            lucide.createIcons();
            loadTasksData().then(() => updateDashboard());
            return;
        }

        // Supabase Mode
        authOverlay.style.display = 'flex';
        dashboardWrapper.style.display = 'none';

        supabase.auth.onAuthStateChange(async (event, session) => {
            currentUserSession = session;
            if (session) {
                // Logged in
                authOverlay.style.display = 'none';
                dashboardWrapper.style.display = 'flex';
                userEmailDisplay.textContent = session.user.email;

                await loadTasksData();
                updateDashboard();
            } else {
                // Logged out
                authOverlay.style.display = 'flex';
                dashboardWrapper.style.display = 'none';
                authForm.reset();
                authMessage.style.display = 'none';
            }
        });
    };

    // ----------------------------------------------------------------------
    // 6. DATE FILTER UTILITIES
    // ----------------------------------------------------------------------
    const parseLocalDate = (dateStr) => {
        const parts = dateStr.split('-');
        return new Date(parts[0], parts[1] - 1, parts[2]);
    };

    const formatLocalDate = (dateObj) => {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    };

    const getTodayDateString = () => {
        return formatLocalDate(new Date());
    };

    const isTaskInSelectedDateRange = (task) => {
        const taskDate = parseLocalDate(task.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (currentFilterRange === 'today') {
            const todayStr = getTodayDateString();
            return task.date === todayStr;
        }

        if (currentFilterRange === 'week') {
            const currentDay = today.getDay();
            const dayOffset = currentDay === 0 ? 6 : currentDay - 1; // Mon to Sun

            const monday = new Date(today);
            monday.setDate(today.getDate() - dayOffset);

            const sunday = new Date(monday);
            sunday.setDate(monday.getDate() + 6);
            sunday.setHours(23, 59, 59, 999);

            return taskDate >= monday && taskDate <= sunday;
        }

        if (currentFilterRange === 'month') {
            return taskDate.getMonth() === today.getMonth() && taskDate.getFullYear() === today.getFullYear();
        }

        if (currentFilterRange === 'custom') {
            if (!customStartDate || !customEndDate) return true;
            const start = parseLocalDate(customStartDate);
            const end = parseLocalDate(customEndDate);
            end.setHours(23, 59, 59, 999);
            return taskDate >= start && taskDate <= end;
        }

        return true;
    };

    const formatMinutesToHoursMinutes = (totalMinutes) => {
        const hrs = Math.floor(totalMinutes / 60);
        const mins = totalMinutes % 60;

        let output = '';
        if (hrs > 0) output += `${hrs} Hour${hrs > 1 ? 's' : ''}`;
        if (mins > 0) {
            if (output) output += ' ';
            output += `${mins} Minute${mins > 1 ? 's' : ''}`;
        }
        return output || '0 Minutes';
    };

    const formatMinutesAbbreviated = (totalMinutes) => {
        const hrs = Math.floor(totalMinutes / 60);
        const mins = totalMinutes % 60;
        return `${hrs}h ${mins}m`;
    };

    const formatDisplayDate = (dateStr) => {
        const parts = dateStr.split('-');
        if (parts.length !== 3) return dateStr;
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    };

    // ----------------------------------------------------------------------
    // 7. CHART CREATION (Chart.js Light Theme Configuration)
    // ----------------------------------------------------------------------
    const updateCharts = (filteredTasks) => {
        const counts = { Email: 0, SMS: 0, Push: 0, 'Discover Card': 0 };
        filteredTasks.forEach(task => {
            if (counts[task.type] !== undefined) {
                counts[task.type]++;
            }
        });

        typeDistributionSummary.innerHTML = `
            <span><strong>Email:</strong> ${counts.Email}</span>
            <span>|</span>
            <span><strong>SMS:</strong> ${counts.SMS}</span>
            <span>|</span>
            <span><strong>Push:</strong> ${counts.Push}</span>
            <span>|</span>
            <span><strong>Discover Card:</strong> ${counts['Discover Card']}</span>
        `;

        renderTypeBarChart(counts);

        const dailyTrendData = prepareDailyTrendData(filteredTasks);
        renderTrendLineChart(dailyTrendData);
    };

    const renderTypeBarChart = (counts) => {
        const ctx = document.getElementById('typeBarChart').getContext('2d');
        const data = {
            labels: ['Email', 'SMS', 'Push', 'Discover Card'],
            datasets: [{
                label: 'Tasks Count',
                data: [counts.Email, counts.SMS, counts.Push, counts['Discover Card']],
                backgroundColor: [
                    'rgba(99, 102, 241, 0.4)',
                    'rgba(16, 185, 129, 0.4)',
                    'rgba(245, 158, 11, 0.4)',
                    'rgba(236, 72, 153, 0.4)'
                ],
                borderColor: [
                    '#6366f1',
                    '#10b981',
                    '#f59e0b',
                    '#ec4899'
                ],
                borderWidth: 2,
                borderRadius: 8,
                hoverBackgroundColor: [
                    'rgba(99, 102, 241, 0.65)',
                    'rgba(16, 185, 129, 0.65)',
                    'rgba(245, 158, 11, 0.65)',
                    'rgba(236, 72, 153, 0.65)'
                ],
            }]
        };

        const config = {
            type: 'bar',
            data: data,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#ffffff',
                        titleColor: '#1f2937',
                        bodyColor: '#4b5563',
                        titleFont: { family: 'Inter', size: 12, weight: 'bold' },
                        bodyFont: { family: 'Inter', size: 12 },
                        padding: 10,
                        borderColor: '#d1d9e6',
                        borderWidth: 1,
                        displayColors: true,
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: '#4b5563',
                            stepSize: 1,
                            font: { family: 'Inter', size: 11, weight: '600' }
                        },
                        grid: { color: 'rgba(209, 217, 230, 0.4)' }
                    },
                    x: {
                        ticks: {
                            color: '#4b5563',
                            font: { family: 'Inter', size: 11, weight: '700' }
                        },
                        grid: { display: false }
                    }
                }
            }
        };

        if (typeChartInstance) {
            typeChartInstance.destroy();
        }
        typeChartInstance = new Chart(ctx, config);
    };

    const prepareDailyTrendData = (filteredTasks) => {
        const completedTasks = filteredTasks.filter(t => t.status === 'Done');

        let dateLabels = [];
        let dateCounts = {};

        if (currentFilterRange === 'today') {
            const todayStr = getTodayDateString();
            dateLabels = [todayStr];
            dateCounts[todayStr] = completedTasks.length;
        }
        else if (currentFilterRange === 'week') {
            const today = new Date();
            const currentDay = today.getDay();
            const dayOffset = currentDay === 0 ? 6 : currentDay - 1;

            const startOfWeek = new Date(today);
            startOfWeek.setDate(today.getDate() - dayOffset);

            for (let i = 0; i < 7; i++) {
                const tempDate = new Date(startOfWeek);
                tempDate.setDate(startOfWeek.getDate() + i);
                const dateStr = formatLocalDate(tempDate);
                dateLabels.push(dateStr);
                dateCounts[dateStr] = 0;
            }
        }
        else if (currentFilterRange === 'month') {
            const today = new Date();
            const year = today.getFullYear();
            const month = today.getMonth();
            const daysInMonth = new Date(year, month + 1, 0).getDate();

            for (let i = 1; i <= daysInMonth; i++) {
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
                dateLabels.push(dateStr);
                dateCounts[dateStr] = 0;
            }
        }
        else if (currentFilterRange === 'custom' && customStartDate && customEndDate) {
            const start = parseLocalDate(customStartDate);
            const end = parseLocalDate(customEndDate);
            const diffTime = Math.abs(end - start);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays > 31) {
                const uniqueDatesSet = new Set(completedTasks.map(t => t.date));
                dateLabels = Array.from(uniqueDatesSet).sort();
                dateLabels.forEach(d => { dateCounts[d] = 0; });
            } else {
                for (let i = 0; i <= diffDays; i++) {
                    const tempDate = new Date(start);
                    tempDate.setDate(start.getDate() + i);
                    const dateStr = formatLocalDate(tempDate);
                    dateLabels.push(dateStr);
                    dateCounts[dateStr] = 0;
                }
            }
        }
        else {
            const uniqueDatesSet = new Set(completedTasks.map(t => t.date));
            dateLabels = Array.from(uniqueDatesSet).sort();
            dateLabels.forEach(d => { dateCounts[d] = 0; });
        }

        completedTasks.forEach(task => {
            if (dateCounts[task.date] !== undefined) {
                dateCounts[task.date]++;
            } else if (currentFilterRange === 'custom' || !currentFilterRange) {
                dateCounts[task.date] = 1;
                if (!dateLabels.includes(task.date)) {
                    dateLabels.push(task.date);
                }
            }
        });

        dateLabels.sort();

        const friendlyLabels = dateLabels.map(dateStr => {
            const d = parseLocalDate(dateStr);
            if (currentFilterRange === 'week') {
                return d.toLocaleDateString('en-US', { weekday: 'short' });
            }
            return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
        });

        const dataPoints = dateLabels.map(d => dateCounts[d] || 0);

        return {
            labels: friendlyLabels,
            data: dataPoints
        };
    };

    const renderTrendLineChart = (trendData) => {
        const ctx = document.getElementById('dailyTrendChart').getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 0, 200);
        gradient.addColorStop(0, 'rgba(79, 70, 229, 0.25)');
        gradient.addColorStop(1, 'rgba(238, 242, 247, 0.01)');

        const data = {
            labels: trendData.labels,
            datasets: [{
                label: 'Completed Tasks',
                data: trendData.data,
                fill: true,
                backgroundColor: gradient,
                borderColor: '#4f46e5',
                borderWidth: 3,
                tension: 0.35,
                pointBackgroundColor: '#4f46e5',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 2,
                pointRadius: 5,
                pointHoverRadius: 7,
            }]
        };

        const config = {
            type: 'line',
            data: data,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#ffffff',
                        titleColor: '#1f2937',
                        bodyColor: '#4b5563',
                        titleFont: { family: 'Inter', size: 12, weight: 'bold' },
                        bodyFont: { family: 'Inter', size: 12 },
                        padding: 10,
                        borderColor: '#d1d9e6',
                        borderWidth: 1,
                        displayColors: false,
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: '#4b5563',
                            stepSize: 1,
                            font: { family: 'Inter', size: 11, weight: '600' }
                        },
                        grid: { color: 'rgba(209, 217, 230, 0.4)' }
                    },
                    x: {
                        ticks: {
                            color: '#4b5563',
                            font: { family: 'Inter', size: 11, weight: '600' }
                        },
                        grid: { display: false }
                    }
                }
            }
        };

        if (trendChartInstance) {
            trendChartInstance.destroy();
        }
        trendChartInstance = new Chart(ctx, config);
    };

    // ----------------------------------------------------------------------
    // 8. CORE RENDER ENGINE (CARDS & TABLES)
    // ----------------------------------------------------------------------
    const updateDashboard = () => {
        // A. Filter tasks by Date Filter
        const dateFilteredTasks = tasks.filter(isTaskInSelectedDateRange);

        // B. Calculate summary stats
        const total = dateFilteredTasks.length;
        const completed = dateFilteredTasks.filter(t => t.status === 'Done').length;
        const pending = total - completed;
        const totalTimeMinutes = dateFilteredTasks.reduce((acc, t) => acc + t.timeTaken, 0);

        statTotalTasks.textContent = total;
        statCompletedTasks.textContent = completed;
        statPendingTasks.textContent = pending;
        statTotalTime.textContent = formatMinutesAbbreviated(totalTimeMinutes);

        const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
        const pendingRate = total > 0 ? Math.round((pending / total) * 100) : 0;

        statCompletionRate.textContent = `${completionRate}% Completion rate`;
        statPendingRate.textContent = `${pendingRate}% Pending rate`;

        // C. Update Charts
        updateCharts(dateFilteredTasks);

        // D. Filter Table Tasks (Date + Search + Dropdown categories)
        const finalFilteredTasks = dateFilteredTasks.filter(task => {
            const matchesSearch = task.name.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesType = typeFilterValue === 'all' || task.type === typeFilterValue;
            const matchesStatus = statusFilterValue === 'all' || task.status === statusFilterValue;
            return matchesSearch && matchesType && matchesStatus;
        });

        // E. Render table rows
        renderTaskTable(finalFilteredTasks);
    };

    const renderTaskTable = (filteredTasks) => {
        taskTableBody.innerHTML = '';

        if (filteredTasks.length === 0) {
            taskTable.style.display = 'none';
            emptyState.style.display = 'flex';
            return;
        }

        taskTable.style.display = 'table';
        emptyState.style.display = 'none';

        const sortedTasks = [...filteredTasks].sort((a, b) => {
            return new Date(b.date) - new Date(a.date);
        });

        sortedTasks.forEach(task => {
            const tr = document.createElement('tr');
            tr.dataset.id = task.id;

            const badgeClass = task.status === 'Done' ? 'badge-done' : 'badge-pending';

            tr.innerHTML = `
                <td><strong>${formatDisplayDate(task.date)}</strong></td>
                <td><strong>${escapeHTML(task.name)}</strong></td>
                <td><span class="badge badge-type">${escapeHTML(task.type)}</span></td>
                <td>${formatMinutesToHoursMinutes(task.timeTaken)}</td>
                <td>
                    <span class="badge ${badgeClass} status-toggle-badge" title="Click to toggle status">
                        <i data-lucide="${task.status === 'Done' ? 'check-circle-2' : 'alert-circle'}" class="icon-inline"></i>
                        <span>${task.status}</span>
                    </span>
                </td>
                <td>
                    <div class="action-buttons">
                        <button class="action-btn action-btn-edit edit-task-btn" title="Edit Task">
                            <i data-lucide="edit-3"></i>
                        </button>
                        <button class="action-btn action-btn-delete delete-task-btn" title="Delete Task">
                            <i data-lucide="trash-2"></i>
                        </button>
                    </div>
                </td>
            `;

            // Setup Badge Status Toggle click listener
            const statusBadge = tr.querySelector('.status-toggle-badge');
            statusBadge.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleTaskStatus(task.id);
            });

            // Setup Edit Button click listener
            const editBtn = tr.querySelector('.edit-task-btn');
            editBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                openEditTaskModal(task);
            });

            // Setup Delete Button click listener
            const deleteBtn = tr.querySelector('.delete-task-btn');
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteTask(task.id);
            });

            taskTableBody.appendChild(tr);
        });

        lucide.createIcons();
    };

    const escapeHTML = (str) => {
        return str.replace(/[&<>'"]/g,
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    };

    // ----------------------------------------------------------------------
    // 9. CRUD BUSINESS ACTIONS
    // ----------------------------------------------------------------------
    const toggleTaskStatus = async (id) => {
        const found = tasks.find(t => t.id === id);
        if (!found) return;

        const updatedStatus = found.status === 'Done' ? 'Pending' : 'Done';
        found.status = updatedStatus;

        if (isSupabaseConfigured && supabase) {
            try {
                const { error } = await supabase
                    .from('tasks')
                    .update({ status: updatedStatus })
                    .eq('id', id);
                if (error) throw error;
            } catch (e) {
                console.error("Failed to toggle status in Supabase:", e);
                alert("Database update failed: " + (e.message || e));
                return;
            }
        }

        saveTasksData();
        updateDashboard();
    };

    const deleteTask = async (id) => {
        if (isSupabaseConfigured && supabase) {
            try {
                const { error } = await supabase
                    .from('tasks')
                    .delete()
                    .eq('id', id);
                if (error) throw error;
            } catch (e) {
                console.error("Failed to delete from Supabase:", e);
                alert("Database deletion failed: " + (e.message || e));
                return;
            }
        }

        tasks = tasks.filter(t => t.id !== id);
        saveTasksData();
        updateDashboard();
    };

    const saveTask = async (formData) => {
        const totalMinutes = (parseInt(formData.hours) || 0) * 60 + (parseInt(formData.minutes) || 0);

        if (totalMinutes <= 0) {
            alert('Please specify a valid time taken for the task (at least 1 minute).');
            return false;
        }

        const taskData = {
            id: editingTaskId || undefined, // Supabase generates ID on insert
            name: formData.name.trim(),
            type: formData.type,
            timeTaken: totalMinutes,
            date: formData.date,
            status: formData.status
        };

        if (isSupabaseConfigured && supabase) {
            try {
                if (editingTaskId) {
                    // Update
                    const { error } = await supabase
                        .from('tasks')
                        .update({
                            name: taskData.name,
                            type: taskData.type,
                            time_taken: taskData.timeTaken,
                            date: taskData.date,
                            status: taskData.status
                        })
                        .eq('id', editingTaskId);
                    if (error) throw error;

                    tasks = tasks.map(t => t.id === editingTaskId ? { ...taskData, id: editingTaskId } : t);
                } else {
                    // Insert
                    const { data, error } = await supabase
                        .from('tasks')
                        .insert([{
                            name: taskData.name,
                            type: taskData.type,
                            time_taken: taskData.timeTaken,
                            date: taskData.date,
                            status: taskData.status
                        }])
                        .select();
                    if (error) throw error;

                    if (data && data[0]) {
                        tasks.push({
                            id: data[0].id,
                            name: data[0].name,
                            type: data[0].type,
                            timeTaken: data[0].time_taken,
                            date: data[0].date,
                            status: data[0].status
                        });
                    }
                }
            } catch (e) {
                console.error("Error saving task to Supabase:", e);
                alert("Database sync failed: " + (e.message || e));
                return false;
            }
        } else {
            // LocalStorage Mode
            if (editingTaskId) {
                tasks = tasks.map(t => t.id === editingTaskId ? { ...taskData, id: editingTaskId } : t);
            } else {
                taskData.id = 'task-' + Date.now();
                tasks.push(taskData);
            }
            saveTasksData();
        }

        updateDashboard();
        closeModal();
        return true;
    };

    // ----------------------------------------------------------------------
    // 10. MODAL CONTROLS
    // ----------------------------------------------------------------------
    // Add/Edit Task Modal
    const openAddTaskModal = () => {
        editingTaskId = null;
        modalTitle.textContent = 'Add New Task';
        taskForm.reset();
        taskIdInput.value = '';
        taskDateInput.value = getTodayDateString();
        timeHoursInput.value = '0';
        timeMinutesInput.value = '0';
        taskForm.querySelector('input[name="taskStatus"][value="Done"]').checked = true;
        taskModal.classList.add('active');
        taskNameInput.focus();
    };

    const openEditTaskModal = (task) => {
        editingTaskId = task.id;
        modalTitle.textContent = 'Edit Task';
        taskIdInput.value = task.id;
        taskNameInput.value = task.name;
        taskDateInput.value = task.date;
        taskTypeSelect.value = task.type;

        const hrs = Math.floor(task.timeTaken / 60);
        const mins = task.timeTaken % 60;
        timeHoursInput.value = hrs;
        timeMinutesInput.value = mins;

        taskForm.querySelector(`input[name="taskStatus"][value="${task.status}"]`).checked = true;
        taskModal.classList.add('active');
        taskNameInput.focus();
    };

    const closeModal = () => {
        taskModal.classList.remove('active');
        editingTaskId = null;
        taskForm.reset();
    };

    // Password Update Modal
    const openPasswordModal = () => {
        passwordForm.reset();
        passwordMessage.style.display = 'none';
        passwordModal.classList.add('active');
        newPasswordInput.focus();
    };

    const closePasswordModal = () => {
        passwordModal.classList.remove('active');
        passwordForm.reset();
    };

    // ----------------------------------------------------------------------
    // 11. EVENT HANDLERS & REGISTRATIONS
    // ----------------------------------------------------------------------
    // Submit Auth Form (Sign In / Register wrapper)
    authForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = authEmailInput.value.trim();
        const password = authPasswordInput.value;

        // Form submitted using default Sign In btn
        handleSignIn(email, password);
    });

    // Handle Auth Register button click explicitly
    signUpBtn.addEventListener('click', () => {
        const email = authEmailInput.value.trim();
        const password = authPasswordInput.value;

        if (!email || !password) {
            showAuthMessage("Please enter email and password to register.", "error");
            return;
        }
        if (password.length < 6) {
            showAuthMessage("Password must be at least 6 characters.", "error");
            return;
        }

        handleSignUp(email, password);
    });

    // Logout Click Trigger
    logoutBtn.addEventListener('click', handleSignOut);

    // Password Modal Triggers
    openPasswordModalBtn.addEventListener('click', openPasswordModal);
    closePasswordModalBtn.addEventListener('click', closePasswordModal);
    cancelPasswordModalBtn.addEventListener('click', closePasswordModal);
    passwordModal.addEventListener('click', (e) => {
        if (e.target === passwordModal) closePasswordModal();
    });

    passwordForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const newPass = newPasswordInput.value;
        const confirmPass = confirmPasswordInput.value;

        if (newPass !== confirmPass) {
            showPasswordMessage("Passwords do not match.", "error");
            return;
        }

        if (newPass.length < 6) {
            showPasswordMessage("Password must be at least 6 characters.", "error");
            return;
        }

        handlePasswordChange(newPass);
    });

    // Add Task Button Trigger
    openAddTaskModalBtn.addEventListener('click', openAddTaskModal);

    // Modal Close Button handlers
    closeModalBtn.addEventListener('click', closeModal);
    cancelModalBtn.addEventListener('click', closeModal);
    taskModal.addEventListener('click', (e) => {
        if (e.target === taskModal) {
            closeModal();
        }
    });

    // Handle task form submit
    taskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const selectedStatusEl = taskForm.querySelector('input[name="taskStatus"]:checked');
        const formData = {
            name: taskNameInput.value,
            type: taskTypeSelect.value,
            date: taskDateInput.value,
            hours: timeHoursInput.value,
            minutes: timeMinutesInput.value,
            status: selectedStatusEl ? selectedStatusEl.value : 'Done'
        };
        saveTask(formData);
    });

    // Date Filter Navigation Pills Trigger
    dateFilterButtons.forEach(button => {
        button.addEventListener('click', () => {
            dateFilterButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');

            const range = button.dataset.range;
            currentFilterRange = range;

            if (range === 'custom') {
                customDatePickerContainer.style.display = 'flex';
                if (!startDateInput.value) {
                    const end = new Date();
                    const start = new Date();
                    start.setDate(end.getDate() - 7);
                    startDateInput.value = formatLocalDate(start);
                    endDateInput.value = formatLocalDate(end);
                }
                customStartDate = startDateInput.value;
                customEndDate = endDateInput.value;
            } else {
                customDatePickerContainer.style.display = 'none';
            }

            updateDashboard();
        });
    });

    // Applying Custom Datepicker filter
    applyCustomDateBtn.addEventListener('click', () => {
        if (!startDateInput.value || !endDateInput.value) {
            alert('Please select both start and end dates.');
            return;
        }

        const start = parseLocalDate(startDateInput.value);
        const end = parseLocalDate(endDateInput.value);

        if (start > end) {
            alert('Start Date cannot be after End Date.');
            return;
        }

        customStartDate = startDateInput.value;
        customEndDate = endDateInput.value;
        updateDashboard();
    });

    startDateInput.addEventListener('change', () => {
        if (currentFilterRange === 'custom') customStartDate = startDateInput.value;
    });
    endDateInput.addEventListener('change', () => {
        if (currentFilterRange === 'custom') customEndDate = endDateInput.value;
    });

    // Search and Table Filters Event Listeners
    taskSearchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        updateDashboard();
    });

    typeFilter.addEventListener('change', (e) => {
        typeFilterValue = e.target.value;
        updateDashboard();
    });

    statusFilter.addEventListener('change', (e) => {
        statusFilterValue = e.target.value;
        updateDashboard();
    });

    clearFiltersBtn.addEventListener('click', () => {
        taskSearchInput.value = '';
        typeFilter.value = 'all';
        statusFilter.value = 'all';
        searchQuery = '';
        typeFilterValue = 'all';
        statusFilterValue = 'all';
        updateDashboard();
    });

    // ----------------------------------------------------------------------
    // 12. APP INITIALIZATION
    // ----------------------------------------------------------------------
    lucide.createIcons();
    initHeaderDate();
    initAuthObserver();
});
