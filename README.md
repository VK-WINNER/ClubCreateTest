# Club Create 
**How to run the proj:**
1. Clone the src
git clone https://github.com/VK-WINNER/ClubCreateTest.git
2. Go into folder frontend from the "vaishnavbrnch"
3. Start the server on localhost:8081
- python -m http.server 8081 or open the folder in VS Code, right-click index.html, and choose open with Live Server. which should let you view it(I use rider, so I can easily do)
4. Open the app in your browser
- http://localhost:8081
5. Supabase: 
- Create a Supabase project.
- Run the schema (copy and paste)schema.sql in sql editor.
- Paste your project URL and publishable key into supabase-config.js.
- Enable Email auth if you want(I did not) and Realtime on the club_messages table.
- You can set role admin after you register an account from there
**System Architecture:**
- PWA Client
- Backend:Supabase PostgreSQL with WebSockets instead of standard HTTP for Realtime data(RLS Enabled[Bcrypt Password Hashing])
- Hosting:Vercel
- HTML,CSS,JavaScript,SQL,JSON

**Live Demo:** [Click Here](https://kanjclubs.vercel.app/) :D

