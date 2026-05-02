Follow-up changes completed:

1) Quiz attempt reset flow
- Updated the quiz-lock behavior so that after a learner uses all 3 attempts, they must go back to the course content, start from the top, and scroll through the full content again.
- After the content is re-read from top to bottom, the quiz attempts unlock again and the learner receives 3 fresh attempts.
- This behavior now applies to the quiz system used by the PIC, AT89C51, and ESP32 courses.

2) Arduino AR APK download block
- Added an Arduino APK-only AR card in the course AR tab.
- The card includes:
  - QR code generated from the APK link
  - Download APK button
  - Copy APK Link button
  - APK label support
- Added admin dashboard fields to save the Arduino APK link and label directly in the course record.

Files changed:
- src/components/CourseQuiz.jsx
- src/pages/CourseOverview.jsx
- src/pages/AdminDashboard.jsx
- src/lib/db.js

Important note:
- The APK file itself was not included in the uploaded project, so the QR code and buttons will work after you add the real APK URL in the Arduino course data.
