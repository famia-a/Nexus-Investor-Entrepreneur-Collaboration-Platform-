from flask import Flask, request, jsonify, render_template, session, redirect
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room, leave_room
import bcrypt
import jwt
import datetime
import os
import uuid
import json
from dotenv import load_dotenv
from database import db
from werkzeug.utils import secure_filename

load_dotenv()

app = Flask(__name__, 
            template_folder='templates',
            static_folder='static')
app.secret_key = os.getenv('SECRET_KEY', 'your_secret_key_here')
CORS(app)

# Socket.IO configuration
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='eventlet')

JWT_SECRET = os.getenv('JWT_SECRET', 'your_jwt_secret_here')

# ============================================
# DEBUG - Print all registered routes
# ============================================
print("\n" + "="*50)
print("REGISTERED ROUTES:")
print("="*50)
for rule in app.url_map.iter_rules():
    print(f"  {rule.endpoint}: {rule.methods} {rule.rule}")
print("="*50 + "\n")

# ============================================
# PAGE ROUTES
# ============================================

@app.route('/')
def index():
    return render_template('login.html')

@app.route('/dashboard')
def dashboard():
    return render_template('dashboard.html')

@app.route('/portfolio')
def portfolio():
    return render_template('portfolio.html')

@app.route('/messages')
def messages():
    return render_template('messages.html')

@app.route('/settings')
def settings():
    return render_template('settings.html')

@app.route('/notifications')
def notifications():
    return render_template('notifications.html')

# FIXED: Changed to match JavaScript route (with hyphen)
@app.route('/discover_startups')
def discover_startups():
    return render_template('discover_startups.html')

@app.route('/help-support')
def help_support():
    return render_template('help_support.html')

@app.route('/find-investors')
def find_investors():
    return render_template('find_investors.html')

@app.route('/documents')
def documents():
    return render_template('documents.html')

@app.route('/deals')
def deals():
    return render_template('deals.html')

# ============================================
# API ROUTES - USER (CRUD)
# ============================================

@app.route('/api/user/<user_id>', methods=['GET'])
def get_user_by_id(user_id):
    """Get user by ID"""
    try:
        user = db.execute_query(
            'SELECT id, email, full_name, user_type, company_name, industry, bio, location, profile_picture_url, is_verified FROM users WHERE id = %s',
            (user_id,)
        )
        
        if not user or len(user) == 0:
            return jsonify({'success': False, 'message': 'User not found'}), 404
        
        return jsonify({'success': True, 'data': {'user': user[0]}})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/user/<user_id>', methods=['PUT'])
def update_user(user_id):
    """Update user profile"""
    try:
        data = request.json
        print(f"📝 Updating user {user_id}: {data}")
        
        query = """
            UPDATE users SET
                full_name = %s,
                location = %s,
                company_name = %s,
                bio = %s,
                industry = %s,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = %s
        """
        params = (
            data.get('full_name'),
            data.get('location'),
            data.get('company_name'),
            data.get('bio'),
            data.get('industry'),
            user_id
        )
        
        db.execute_insert(query, params)
        
        return jsonify({
            'success': True,
            'message': 'User updated successfully'
        })
        
    except Exception as e:
        print(f"❌ Update user error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - USER SKILLS
# ============================================

@app.route('/api/user-skills/<user_id>', methods=['GET'])
def get_user_skills(user_id):
    """Get user skills"""
    try:
        skills = db.execute_query(
            "SELECT skill_name, proficiency_level FROM user_skills WHERE user_id = %s",
            (user_id,)
        )
        return jsonify({'success': True, 'data': skills})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/user-skills/<user_id>', methods=['PUT'])
def update_user_skills(user_id):
    """Update user skills"""
    try:
        data = request.json
        skills = data.get('skills', [])
        
        # Delete existing skills
        db.execute_insert("DELETE FROM user_skills WHERE user_id = %s", (user_id,))
        
        # Insert new skills
        for skill in skills:
            if skill.strip():
                db.execute_insert("""
                    INSERT INTO user_skills (id, user_id, skill_name, proficiency_level)
                    VALUES (UUID(), %s, %s, 3)
                """, (user_id, skill.strip()))
        
        return jsonify({'success': True, 'message': 'Skills updated'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - INVESTMENT PREFERENCES
# ============================================

@app.route('/api/investment-preferences/<user_id>', methods=['GET'])
def get_investment_preferences(user_id):
    """Get investment preferences for a user"""
    try:
        prefs = db.execute_query(
            "SELECT * FROM investment_preferences WHERE user_id = %s",
            (user_id,)
        )
        
        if prefs and len(prefs) > 0:
            return jsonify({'success': True, 'data': prefs[0]})
        else:
            return jsonify({'success': True, 'data': None})
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/investment-preferences/<user_id>', methods=['PUT'])
def update_investment_preferences(user_id):
    """Update investment preferences"""
    try:
        data = request.json
        print(f"📝 Updating investment preferences for {user_id}: {data}")
        
        # Check if preferences exist
        existing = db.execute_query(
            "SELECT id FROM investment_preferences WHERE user_id = %s",
            (user_id,)
        )
        
        # Convert lists to JSON strings
        preferred_industries = data.get('preferred_industries', [])
        if isinstance(preferred_industries, list):
            preferred_industries = json.dumps(preferred_industries)
        
        if existing and len(existing) > 0:
            # Update
            query = """
                UPDATE investment_preferences SET
                    min_investment = %s,
                    max_investment = %s,
                    preferred_industries = %s,
                    investment_focus = %s,
                    updated_at = CURRENT_TIMESTAMP
                WHERE user_id = %s
            """
            params = (
                data.get('min_investment'),
                data.get('max_investment'),
                preferred_industries,
                data.get('investment_focus', ''),
                user_id
            )
        else:
            # Insert
            query = """
                INSERT INTO investment_preferences (
                    id, user_id, min_investment, max_investment,
                    preferred_industries, investment_focus
                ) VALUES (
                    UUID(), %s, %s, %s, %s, %s
                )
            """
            params = (
                user_id,
                data.get('min_investment'),
                data.get('max_investment'),
                preferred_industries,
                data.get('investment_focus', '')
            )
        
        db.execute_insert(query, params)
        
        return jsonify({'success': True, 'message': 'Preferences updated'})
        
    except Exception as e:
        print(f"❌ Update preferences error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - PORTFOLIO COMPANIES
# ============================================

@app.route('/api/portfolio/companies/<user_id>', methods=['GET'])
def get_portfolio_companies(user_id):
    """Get portfolio companies for an investor"""
    try:
        companies = db.execute_query("""
            SELECT pc.*, sp.startup_name
            FROM portfolio_companies pc
            JOIN startup_profiles sp ON pc.startup_id = sp.id
            WHERE pc.investor_id = %s
            ORDER BY pc.invested_date DESC
        """, (user_id,))
        
        return jsonify({'success': True, 'data': companies})
        
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - INVESTMENT STATS
# ============================================

@app.route('/api/investment/stats/<user_id>', methods=['GET'])
def get_investment_stats(user_id):
    """Get investment statistics for an investor"""
    try:
        # Get deals for this investor
        deals = db.execute_query("""
            SELECT * FROM investment_deals 
            WHERE investor_id = %s
        """, (user_id,))
        
        total = len(deals)
        active = len([d for d in deals if d['deal_stage'] not in ['closed', 'rejected']])
        successful = len([d for d in deals if d['deal_stage'] == 'closed'])
        
        return jsonify({
            'success': True,
            'data': {
                'total_investments': total or 0,
                'active_investments': active or 0,
                'successful_exits': successful or 0,
                'avg_roi': 3.2
            }
        })
        
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - AUTHENTICATION
# ============================================

@app.route('/api/register', methods=['POST'])
def register():
    """Register a new user"""
    try:
        print("📝 Registration request received")
        data = request.get_json()
        print(f"📝 Data: {data}")
        
        if not data:
            return jsonify({
                'success': False,
                'message': 'No data provided'
            }), 400
        
        email = data.get('email', '').strip()
        password = data.get('password', '')
        full_name = data.get('fullName', '').strip()
        user_type = data.get('userType', 'entrepreneur')
        company_name = data.get('companyName', '').strip()
        industry = data.get('industry', '').strip()
        bio = data.get('bio', '').strip()
        location = data.get('location', '').strip()

        # Validate required fields
        if not all([email, password, full_name, user_type]):
            return jsonify({
                'success': False,
                'message': 'Missing required fields: email, password, full_name, user_type'
            }), 400

        # Check if user exists
        existing = db.execute_query('SELECT * FROM users WHERE email = %s', (email,))
        if existing and len(existing) > 0:
            return jsonify({
                'success': False,
                'message': 'Email already registered'
            }), 400

        # Hash password
        hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
        
        # Generate UUID manually
        user_id = str(uuid.uuid4())

        # Insert user
        query = """
            INSERT INTO users (
                id, email, password_hash, full_name, user_type, 
                company_name, industry, bio, location
            ) VALUES (
                %s, %s, %s, %s, %s, %s, %s, %s, %s
            )
        """
        params = (
            user_id,
            email, 
            hashed_password.decode('utf-8'), 
            full_name, 
            user_type, 
            company_name or None, 
            industry or None, 
            bio or None, 
            location or None
        )
        
        print(f"📝 Inserting user: {email}")
        result = db.execute_insert(query, params)
        
        if not result:
            return jsonify({
                'success': False,
                'message': 'User creation failed - database error'
            }), 500

        # Get created user
        user_data = db.execute_query(
            'SELECT id, email, full_name, user_type, company_name, industry, bio, location, is_verified, created_at FROM users WHERE email = %s',
            (email,)
        )

        if not user_data or len(user_data) == 0:
            return jsonify({
                'success': False,
                'message': 'User created but could not retrieve data'
            }), 500

        user = user_data[0]
        print(f"✅ User created successfully: {user['email']}")

        # Generate token
        token = jwt.encode({
            'userId': user['id'],
            'email': user['email'],
            'userType': user['user_type'],
            'exp': datetime.datetime.utcnow() + datetime.timedelta(days=7)
        }, JWT_SECRET, algorithm='HS256')

        return jsonify({
            'success': True,
            'data': {
                'user': user,
                'token': token
            }
        }), 201

    except Exception as e:
        print(f"❌ Registration error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

@app.route('/api/login', methods=['POST'])
def login():
    """Login user"""
    try:
        print("\n" + "="*50)
        print("🔐 LOGIN ATTEMPT")
        print("="*50)
        
        data = request.get_json()
        print(f"📝 Request data: {data}")
        
        if not data:
            return jsonify({
                'success': False,
                'message': 'No data provided'
            }), 400
        
        email = data.get('email', '').strip()
        password = data.get('password', '')
        user_type = data.get('userType', 'entrepreneur')

        print(f"📧 Email: {email}")
        print(f"👤 User Type: {user_type}")

        if not all([email, password]):
            return jsonify({
                'success': False,
                'message': 'Missing email or password'
            }), 400

        # Get user from database
        print(f"🔍 Looking up user: {email}")
        users = db.execute_query('SELECT * FROM users WHERE email = %s', (email,))
        
        print(f"📊 Found {len(users) if users else 0} users")
        
        if not users or len(users) == 0:
            print("❌ User not found")
            return jsonify({
                'success': False,
                'message': 'Invalid credentials'
            }), 401

        user = users[0]
        print(f"👤 User found: {user['full_name']}")

        # Verify password
        try:
            valid_password = bcrypt.checkpw(password.encode('utf-8'), user['password_hash'].encode('utf-8'))
            print(f"✅ Password valid: {valid_password}")
        except Exception as e:
            print(f"❌ Password check error: {e}")
            valid_password = False

        if not valid_password:
            print("❌ Invalid password")
            return jsonify({
                'success': False,
                'message': 'Invalid credentials'
            }), 401

        # Check user type matches
        if user_type and user['user_type'] != user_type and user['user_type'] != 'both':
            print(f"❌ User type mismatch: {user['user_type']} vs {user_type}")
            return jsonify({
                'success': False,
                'message': f'Invalid user type. You are registered as {user["user_type"]}'
            }), 401

        # Update last login
        db.execute_insert('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = %s', (user['id'],))

        # Generate token
        token = jwt.encode({
            'userId': user['id'],
            'email': user['email'],
            'userType': user['user_type'],
            'exp': datetime.datetime.utcnow() + datetime.timedelta(days=7)
        }, JWT_SECRET, algorithm='HS256')

        # Remove password hash from response
        user.pop('password_hash', None)

        print(f"✅ Login successful for: {user['email']}")
        print("="*50 + "\n")

        return jsonify({
            'success': True,
            'data': {
                'user': user,
                'token': token
            }
        })

    except Exception as e:
        print(f"❌ Login error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

@app.route('/api/verify', methods=['GET'])
def verify_token():
    """Verify if token is valid"""
    try:
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not token:
            return jsonify({
                'success': False,
                'message': 'No token provided'
            }), 401
        
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        return jsonify({
            'success': True,
            'data': {'userId': decoded['userId']}
        })
    except jwt.ExpiredSignatureError:
        return jsonify({
            'success': False,
            'message': 'Token expired'
        }), 401
    except jwt.InvalidTokenError:
        return jsonify({
            'success': False,
            'message': 'Invalid token'
        }), 401
    except Exception as e:
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

@app.route('/api/user', methods=['GET'])
def get_current_user():
    """Get current user from token"""
    try:
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not token:
            return jsonify({
                'success': False,
                'message': 'No token provided'
            }), 401
        
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        user_id = decoded['userId']
        
        user = db.execute_query(
            'SELECT id, email, full_name, user_type, company_name, industry, bio, location, is_verified, created_at FROM users WHERE id = %s',
            (user_id,)
        )
        
        if not user or len(user) == 0:
            return jsonify({
                'success': False,
                'message': 'User not found'
            }), 404
        
        return jsonify({
            'success': True,
            'data': {'user': user[0]}
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

@app.route('/api/users/investors', methods=['GET'])
def get_investors():
    """Get all investors"""
    try:
        investors = db.execute_query("""
            SELECT id, email, full_name, company_name, industry, bio, 
                   profile_picture_url, location, is_verified
            FROM users 
            WHERE user_type IN ('investor', 'both') AND is_active = 1
            ORDER BY created_at DESC
        """)
        return jsonify({'success': True, 'data': investors})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - STARTUPS (CRUD)
# ============================================

@app.route('/api/startups/all', methods=['GET'])
def get_all_startups():
    """Get all startups"""
    try:
        startups = db.execute_query("""
            SELECT sp.*, u.full_name as founder_name, u.email
            FROM startup_profiles sp
            JOIN users u ON sp.user_id = u.id
            WHERE u.is_active = 1
            ORDER BY sp.created_at DESC
        """)
        print(f"📊 Found {len(startups) if startups else 0} startups")
        return jsonify({'success': True, 'data': startups})
    except Exception as e:
        print(f"❌ Get all startups error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/startups/user/<user_id>', methods=['GET'])
def get_user_startups(user_id):
    """Get startups for a specific user"""
    try:
        startups = db.execute_query("""
            SELECT * FROM startup_profiles 
            WHERE user_id = %s
            ORDER BY created_at DESC
        """, (user_id,))
        return jsonify({'success': True, 'data': startups})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/startup/create', methods=['POST'])
def create_startup():
    """Create a new startup profile"""
    try:
        data = request.json
        user_id = data.get('user_id')
        
        query = """
            INSERT INTO startup_profiles (
                id, user_id, startup_name, description, industry,
                funding_stage, funding_goal, equity_offered,
                founded_date, team_size, problem_statement,
                solution, location
            ) VALUES (
                UUID(), %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
            )
        """
        params = (
            user_id,
            data.get('startup_name'),
            data.get('description'),
            data.get('industry'),
            data.get('funding_stage'),
            data.get('funding_goal', 0),
            data.get('equity_offered', 0),
            data.get('founded_date'),
            data.get('team_size', 0),
            data.get('problem_statement'),
            data.get('solution'),
            data.get('location')
        )
        
        result = db.execute_insert(query, params)
        
        if result:
            return jsonify({
                'success': True,
                'message': 'Startup created successfully'
            }), 201
        else:
            return jsonify({
                'success': False,
                'message': 'Failed to create startup'
            }), 500
            
    except Exception as e:
        print(f"❌ Create startup error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/startup/<startup_id>', methods=['GET'])
def get_startup(startup_id):
    """Get a single startup by ID"""
    try:
        startup = db.execute_query(
            "SELECT * FROM startup_profiles WHERE id = %s",
            (startup_id,)
        )
        
        if startup and len(startup) > 0:
            return jsonify({'success': True, 'data': startup[0]})
        else:
            return jsonify({'success': False, 'message': 'Startup not found'}), 404
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/startup/<startup_id>', methods=['PUT'])
def update_startup(startup_id):
    """Update a startup profile"""
    try:
        data = request.json
        
        query = """
            UPDATE startup_profiles SET
                startup_name = %s,
                description = %s,
                industry = %s,
                funding_stage = %s,
                funding_goal = %s,
                equity_offered = %s,
                founded_date = %s,
                team_size = %s,
                problem_statement = %s,
                solution = %s,
                location = %s,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = %s
        """
        params = (
            data.get('startup_name'),
            data.get('description'),
            data.get('industry'),
            data.get('funding_stage'),
            data.get('funding_goal', 0),
            data.get('equity_offered', 0),
            data.get('founded_date'),
            data.get('team_size', 0),
            data.get('problem_statement'),
            data.get('solution'),
            data.get('location'),
            startup_id
        )
        
        db.execute_insert(query, params)
        
        return jsonify({
            'success': True,
            'message': 'Startup updated successfully'
        })
        
    except Exception as e:
        print(f"❌ Update startup error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/startup/<startup_id>', methods=['DELETE'])
def delete_startup(startup_id):
    """Delete a startup profile"""
    try:
        db.execute_insert(
            "DELETE FROM startup_profiles WHERE id = %s",
            (startup_id,)
        )
        
        return jsonify({
            'success': True,
            'message': 'Startup deleted successfully'
        })
        
    except Exception as e:
        print(f"❌ Delete startup error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - CONNECTIONS
# ============================================

@app.route('/api/connections/user/<user_id>', methods=['GET'])
def get_user_connections(user_id):
    """Get connections for a user"""
    try:
        connections = db.execute_query("""
            SELECT c.*, u.full_name as connected_user_name, u.email, u.company_name, u.user_type
            FROM connections c
            JOIN users u ON c.connected_user_id = u.id
            WHERE c.user_id = %s
            ORDER BY c.created_at DESC
        """, (user_id,))
        return jsonify({'success': True, 'data': connections})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - MEETINGS
# ============================================

@app.route('/api/meetings/user/<user_id>', methods=['GET'])
def get_user_meetings(user_id):
    """Get meetings for a user"""
    try:
        meetings = db.execute_query("""
            SELECT m.*, u1.full_name as organizer_name, u2.full_name as participant_name
            FROM meetings m
            LEFT JOIN users u1 ON m.organizer_id = u1.id
            LEFT JOIN users u2 ON m.participant_id = u2.id
            WHERE m.organizer_id = %s OR m.participant_id = %s
            ORDER BY m.scheduled_time DESC
        """, (user_id, user_id))
        return jsonify({'success': True, 'data': meetings})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - DEALS
# ============================================

@app.route('/api/deals/investor/<investor_id>', methods=['GET'])
def get_investor_deals(investor_id):
    """Get deals for an investor"""
    try:
        deals = db.execute_query("""
            SELECT d.*, sp.startup_name, u.full_name as entrepreneur_name
            FROM investment_deals d
            JOIN startup_profiles sp ON d.startup_id = sp.id
            JOIN users u ON sp.user_id = u.id
            WHERE d.investor_id = %s
            ORDER BY d.created_at DESC
        """, (investor_id,))
        return jsonify({'success': True, 'data': deals})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - MESSAGES
# ============================================

@app.route('/api/messages/<user_id>', methods=['GET'])
def get_messages(user_id):
    """Get all messages for a user"""
    try:
        conversations = db.execute_query("""
            SELECT 
                m.*,
                u.id as other_user_id,
                u.full_name as other_user_name,
                u.profile_picture_url as other_user_avatar,
                (SELECT COUNT(*) FROM messages WHERE sender_id = u.id AND receiver_id = %s AND is_read = FALSE) as unread_count
            FROM messages m
            JOIN users u ON (m.sender_id = u.id OR m.receiver_id = u.id)
            WHERE (m.sender_id = %s OR m.receiver_id = %s)
                AND u.id != %s
            GROUP BY u.id
            ORDER BY m.created_at DESC
        """, (user_id, user_id, user_id, user_id))
        
        return jsonify({'success': True, 'data': conversations})
        
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/messages/conversation/<user1_id>/<user2_id>', methods=['GET'])
def get_conversation(user1_id, user2_id):
    """Get conversation between two users"""
    try:
        messages = db.execute_query("""
            SELECT m.*, u.full_name as sender_name
            FROM messages m
            JOIN users u ON m.sender_id = u.id
            WHERE (sender_id = %s AND receiver_id = %s)
                OR (sender_id = %s AND receiver_id = %s)
            ORDER BY created_at ASC
        """, (user1_id, user2_id, user2_id, user1_id))
        
        return jsonify({'success': True, 'data': messages})
        
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/messages/send', methods=['POST'])
def send_message_rest():
    """Send a message via REST API"""
    try:
        data = request.json
        sender_id = data.get('sender_id')
        receiver_id = data.get('receiver_id')
        content = data.get('content')
        message_type = data.get('message_type', 'text')
        
        if not all([sender_id, receiver_id, content]):
            return jsonify({'success': False, 'message': 'Missing required fields'}), 400
        
        message_id = str(uuid.uuid4())
        query = """
            INSERT INTO messages (id, sender_id, receiver_id, content, message_type, created_at)
            VALUES (%s, %s, %s, %s, %s, CURRENT_TIMESTAMP)
        """
        db.execute_insert(query, (message_id, sender_id, receiver_id, content, message_type))
        
        sender = db.execute_query(
            "SELECT full_name FROM users WHERE id = %s",
            (sender_id,)
        )
        
        message_data = {
            'id': message_id,
            'sender_id': sender_id,
            'receiver_id': receiver_id,
            'content': content,
            'message_type': message_type,
            'created_at': datetime.datetime.now().isoformat(),
            'sender_name': sender[0]['full_name'] if sender else 'Unknown'
        }
        
        return jsonify({'success': True, 'data': message_data}), 201
        
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - NOTIFICATIONS
# ============================================

@app.route('/api/notifications/<user_id>', methods=['GET'])
def get_notifications(user_id):
    """Get all notifications for a user"""
    try:
        notifications = db.execute_query("""
            SELECT * FROM notifications 
            WHERE user_id = %s 
            ORDER BY created_at DESC
        """, (user_id,))
        
        return jsonify({'success': True, 'data': notifications})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/notifications/<notification_id>/read', methods=['PUT'])
def mark_notification_read(notification_id):
    """Mark a notification as read"""
    try:
        db.execute_insert("""
            UPDATE notifications 
            SET is_read = TRUE, read_at = CURRENT_TIMESTAMP 
            WHERE id = %s
        """, (notification_id,))
        
        return jsonify({'success': True, 'message': 'Notification marked as read'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/notifications/<user_id>/read-all', methods=['PUT'])
def mark_all_notifications_read(user_id):
    """Mark all notifications as read for a user"""
    try:
        db.execute_insert("""
            UPDATE notifications 
            SET is_read = TRUE, read_at = CURRENT_TIMESTAMP 
            WHERE user_id = %s AND is_read = FALSE
        """, (user_id,))
        
        return jsonify({'success': True, 'message': 'All notifications marked as read'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/notifications/<notification_id>', methods=(['DELETE']))
def delete_notification(notification_id):
    """Delete a notification"""
    try:
        db.execute_insert("DELETE FROM notifications WHERE id = %s", (notification_id,))
        return jsonify({'success': True, 'message': 'Notification deleted'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# CREATE NOTIFICATION (Helper Function)
# ============================================

def create_notification(user_id, type, title, message, link=None):
    """Helper function to create a notification"""
    try:
        notification_id = str(uuid.uuid4())
        query = """
            INSERT INTO notifications (id, user_id, type, title, content, link, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, CURRENT_TIMESTAMP)
        """
        db.execute_insert(query, (notification_id, user_id, type, title, message, link))
        
        socketio.emit('new_notification', {
            'id': notification_id,
            'type': type,
            'title': title,
            'message': message,
            'link': link,
            'created_at': datetime.datetime.now().isoformat(),
            'is_read': False
        }, room=f"user_{user_id}")
        
        return notification_id
    except Exception as e:
        print(f"❌ Create notification error: {e}")
        return None

# ============================================
# SOCKET.IO EVENTS
# ============================================

@socketio.on('connect')
def handle_connect():
    print(f"🔌 Client connected: {request.sid}")
    token = request.args.get('token')
    if token:
        try:
            decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
            user_id = decoded['userId']
            join_room(f"user_{user_id}")
            session['user_id'] = user_id
            emit('connection_success', {'user_id': user_id})
        except Exception as e:
            print(f"❌ Token verification failed: {e}")
            emit('connection_error', {'message': 'Authentication failed'})

@socketio.on('disconnect')
def handle_disconnect():
    print(f"🔌 Client disconnected: {request.sid}")
    if 'user_id' in session:
        print(f"👤 User {session['user_id']} disconnected")

@socketio.on('send_message')
def handle_send_message(data):
    try:
        sender_id = session.get('user_id')
        receiver_id = data.get('receiver_id')
        content = data.get('content')
        message_type = data.get('message_type', 'text')
        
        if not sender_id or not receiver_id or not content:
            emit('message_error', {'message': 'Missing required fields'})
            return

        message_id = str(uuid.uuid4())
        query = """
            INSERT INTO messages (id, sender_id, receiver_id, content, message_type, created_at)
            VALUES (%s, %s, %s, %s, %s, CURRENT_TIMESTAMP)
        """
        db.execute_insert(query, (message_id, sender_id, receiver_id, content, message_type))
        
        sender = db.execute_query(
            "SELECT id, full_name, profile_picture_url FROM users WHERE id = %s",
            (sender_id,)
        )
        
        message_data = {
            'id': message_id,
            'sender_id': sender_id,
            'receiver_id': receiver_id,
            'content': content,
            'message_type': message_type,
            'created_at': datetime.datetime.now().isoformat(),
            'sender_name': sender[0]['full_name'] if sender else 'Unknown',
            'sender_avatar': sender[0]['profile_picture_url'] if sender and sender[0]['profile_picture_url'] else None
        }
        
        emit('new_message', message_data, room=f"user_{receiver_id}")
        emit('message_sent', {'id': message_id}, room=f"user_{sender_id}")
        
        sender_name = sender[0]['full_name'] if sender else 'Someone'
        create_notification(
            user_id=receiver_id,
            type='message',
            title=sender_name,
            message=f"sent you a message: {content[:50]}{'...' if len(content) > 50 else ''}",
            link=f'/messages?user={sender_id}'
        )
        
        print(f"📨 Message sent from {sender_id} to {receiver_id}")
        
    except Exception as e:
        print(f"❌ Send message error: {e}")
        emit('message_error', {'message': str(e)})

@socketio.on('mark_as_read')
def handle_mark_as_read(data):
    try:
        user_id = session.get('user_id')
        sender_id = data.get('sender_id')
        
        if not user_id or not sender_id:
            return
        
        db.execute_insert("""
            UPDATE messages 
            SET is_read = TRUE, read_at = CURRENT_TIMESTAMP 
            WHERE sender_id = %s AND receiver_id = %s AND is_read = FALSE
        """, (sender_id, user_id))
        
        emit('messages_read', {'by_user': user_id}, room=f"user_{sender_id}")
        
    except Exception as e:
        print(f"❌ Mark as read error: {e}")

@socketio.on('typing')
def handle_typing(data):
    try:
        user_id = session.get('user_id')
        receiver_id = data.get('receiver_id')
        is_typing = data.get('is_typing', False)
        
        if user_id and receiver_id:
            emit('user_typing', {
                'user_id': user_id,
                'is_typing': is_typing
            }, room=f"user_{receiver_id}")
            
    except Exception as e:
        print(f"❌ Typing error: {e}")

@socketio.on('start_call')
def handle_start_call(data):
    try:
        caller_id = session.get('user_id')
        receiver_id = data.get('receiver_id')
        call_type = data.get('call_type', 'video')
        
        if not caller_id or not receiver_id:
            emit('call_error', {'message': 'Missing user info'})
            return
        
        caller = db.execute_query(
            "SELECT id, full_name FROM users WHERE id = %s",
            (caller_id,)
        )
        
        call_data = {
            'caller_id': caller_id,
            'caller_name': caller[0]['full_name'] if caller else 'Unknown',
            'call_type': call_type,
            'room_id': f"call_{caller_id}_{receiver_id}_{int(datetime.datetime.now().timestamp())}"
        }
        
        emit('incoming_call', call_data, room=f"user_{receiver_id}")
        
    except Exception as e:
        print(f"❌ Start call error: {e}")
        emit('call_error', {'message': str(e)})

@socketio.on('call_response')
def handle_call_response(data):
    try:
        receiver_id = session.get('user_id')
        caller_id = data.get('caller_id')
        accepted = data.get('accepted', False)
        room_id = data.get('room_id')
        
        emit('call_response', {
            'receiver_id': receiver_id,
            'accepted': accepted,
            'room_id': room_id
        }, room=f"user_{caller_id}")
        
    except Exception as e:
        print(f"❌ Call response error: {e}")

@socketio.on('webrtc_offer')
def handle_webrtc_offer(data):
    try:
        target_id = data.get('target_id')
        offer = data.get('offer')
        
        emit('webrtc_offer', {
            'from': session.get('user_id'),
            'offer': offer
        }, room=f"user_{target_id}")
        
    except Exception as e:
        print(f"❌ WebRTC offer error: {e}")

@socketio.on('webrtc_answer')
def handle_webrtc_answer(data):
    try:
        target_id = data.get('target_id')
        answer = data.get('answer')
        
        emit('webrtc_answer', {
            'from': session.get('user_id'),
            'answer': answer
        }, room=f"user_{target_id}")
        
    except Exception as e:
        print(f"❌ WebRTC answer error: {e}")

@socketio.on('webrtc_ice_candidate')
def handle_webrtc_ice_candidate(data):
    try:
        target_id = data.get('target_id')
        candidate = data.get('candidate')
        
        emit('webrtc_ice_candidate', {
            'from': session.get('user_id'),
            'candidate': candidate
        }, room=f"user_{target_id}")
        
    except Exception as e:
        print(f"❌ WebRTC ICE candidate error: {e}")

# ============================================
# API ROUTES - NOTIFICATION PREFERENCES
# ============================================

@app.route('/api/notification-preferences/<user_id>', methods=['GET'])
def get_notification_preferences(user_id):
    """Get notification preferences for a user"""
    try:
        prefs = db.execute_query(
            "SELECT * FROM notification_preferences WHERE user_id = %s",
            (user_id,)
        )
        
        if prefs and len(prefs) > 0:
            return jsonify({'success': True, 'data': prefs[0]})
        else:
            return jsonify({'success': True, 'data': None})
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/notification-preferences/<user_id>', methods=['PUT'])
def update_notification_preferences(user_id):
    """Update notification preferences"""
    try:
        data = request.json
        
        # Check if preferences exist
        existing = db.execute_query(
            "SELECT id FROM notification_preferences WHERE user_id = %s",
            (user_id,)
        )
        
        if existing and len(existing) > 0:
            query = """
                UPDATE notification_preferences SET
                    email_notifications = %s,
                    message_notifications = %s,
                    connection_notifications = %s,
                    deal_notifications = %s,
                    updated_at = CURRENT_TIMESTAMP
                WHERE user_id = %s
            """
            params = (
                data.get('email_notifications', True),
                data.get('message_notifications', True),
                data.get('connection_notifications', True),
                data.get('deal_notifications', True),
                user_id
            )
        else:
            query = """
                INSERT INTO notification_preferences (
                    id, user_id, email_notifications, message_notifications,
                    connection_notifications, deal_notifications
                ) VALUES (
                    UUID(), %s, %s, %s, %s, %s
                )
            """
            params = (
                user_id,
                data.get('email_notifications', True),
                data.get('message_notifications', True),
                data.get('connection_notifications', True),
                data.get('deal_notifications', True)
            )
        
        db.execute_insert(query, params)
        
        return jsonify({'success': True, 'message': 'Preferences updated'})
        
    except Exception as e:
        print(f"❌ Update notification preferences error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - CHANGE PASSWORD
# ============================================

@app.route('/api/change-password', methods=['POST'])
def change_password():
    """Change user password"""
    try:
        data = request.json
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        
        if not token:
            return jsonify({'success': False, 'message': 'No token provided'}), 401
        
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        user_id = decoded['userId']
        
        current_password = data.get('current_password')
        new_password = data.get('new_password')
        
        if not current_password or not new_password:
            return jsonify({'success': False, 'message': 'Missing password fields'}), 400
        
        if len(new_password) < 6:
            return jsonify({'success': False, 'message': 'Password must be at least 6 characters'}), 400
        
        # Get user
        users = db.execute_query('SELECT * FROM users WHERE id = %s', (user_id,))
        if not users or len(users) == 0:
            return jsonify({'success': False, 'message': 'User not found'}), 404
        
        user = users[0]
        
        # Verify current password
        valid = bcrypt.checkpw(current_password.encode('utf-8'), user['password_hash'].encode('utf-8'))
        if not valid:
            return jsonify({'success': False, 'message': 'Current password is incorrect'}), 401
        
        # Hash new password
        hashed = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt())
        
        # Update password
        db.execute_insert(
            "UPDATE users SET password_hash = %s WHERE id = %s",
            (hashed.decode('utf-8'), user_id)
        )
        
        return jsonify({'success': True, 'message': 'Password updated successfully'})
        
    except Exception as e:
        print(f"❌ Change password error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# API ROUTES - SUPPORT TICKETS
# ============================================

@app.route('/api/support/ticket', methods=['POST'])
def create_support_ticket():
    """Create a support ticket"""
    try:
        data = request.json
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        
        if not token:
            return jsonify({'success': False, 'message': 'No token provided'}), 401
        
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        user_id = decoded['userId']
        
        # Get current user info
        current_user = db.execute_query(
            'SELECT full_name FROM users WHERE id = %s',
            (user_id,)
        )
        user_name = current_user[0]['full_name'] if current_user else 'User'
        
        ticket_id = str(uuid.uuid4())
        query = """
            INSERT INTO support_tickets (
                id, user_id, subject, category, message, priority, status, created_at
            ) VALUES (
                %s, %s, %s, %s, %s, %s, %s, CURRENT_TIMESTAMP
            )
        """
        params = (
            ticket_id,
            user_id,
            data.get('subject'),
            data.get('category'),
            data.get('message'),
            data.get('priority', 'medium'),
            data.get('status', 'open')
        )
        
        result = db.execute_insert(query, params)
        
        if result:
            # Create notification for user
            create_notification(
                user_id=user_id,
                type='system',
                title='Support Ticket Created',
                message=f'Your ticket "{data.get("subject")}" has been submitted. We\'ll get back to you soon.',
                link=f'/help-support'
            )
            
            return jsonify({
                'success': True,
                'message': 'Ticket created successfully',
                'data': {'ticket_id': ticket_id}
            }), 201
        else:
            return jsonify({
                'success': False,
                'message': 'Failed to create ticket'
            }), 500
            
    except Exception as e:
        print(f"❌ Create support ticket error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/support/tickets/<user_id>', methods=['GET'])
def get_support_tickets(user_id):
    """Get support tickets for a user"""
    try:
        tickets = db.execute_query("""
            SELECT * FROM support_tickets 
            WHERE user_id = %s 
            ORDER BY created_at DESC
        """, (user_id,))
        
        return jsonify({'success': True, 'data': tickets})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# ERROR HANDLERS
# ============================================

@app.errorhandler(404)
def not_found(error):
    return jsonify({
        'success': False,
        'message': 'Resource not found'
    }), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({
        'success': False,
        'message': 'Internal server error'
    }), 500

# ============================================
# API ROUTES - DOCUMENTS (CRUD)
# ============================================


# Configure upload folder
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'txt'}

if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/api/documents/user/<user_id>', methods=['GET'])
def get_user_documents(user_id):
    """Get all documents for a user"""
    try:
        documents = db.execute_query("""
            SELECT d.*, 
                   GROUP_CONCAT(ds.shared_with_user_id) as shared_with
            FROM documents d
            LEFT JOIN document_shares ds ON d.id = ds.document_id
            WHERE d.user_id = %s AND d.status != 'archived'
            GROUP BY d.id
            ORDER BY d.created_at DESC
        """, (user_id,))
        
        return jsonify({'success': True, 'data': documents})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/documents/upload', methods=['POST'])
def upload_document():
    """Upload a new document"""
    try:
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not token:
            return jsonify({'success': False, 'message': 'No token provided'}), 401
        
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        user_id = decoded['userId']
        
        # Get form data
        document_name = request.form.get('document_name')
        document_type = request.form.get('document_type')
        description = request.form.get('description')
        is_confidential = request.form.get('is_confidential', 'true') == 'true'
        
        # Check if file is present
        if 'file' not in request.files:
            return jsonify({'success': False, 'message': 'No file uploaded'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'success': False, 'message': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'success': False, 'message': 'File type not allowed'}), 400
        
        # Save file
        filename = secure_filename(file.filename)
        file_path = os.path.join(UPLOAD_FOLDER, f"{uuid.uuid4()}_{filename}")
        file.save(file_path)
        
        file_size = os.path.getsize(file_path)
        file_type = filename.rsplit('.', 1)[1].lower()
        
        # Insert into database
        doc_id = str(uuid.uuid4())
        query = """
            INSERT INTO documents (
                id, user_id, document_name, document_type, description,
                file_url, file_size, file_type, is_confidential, status
            ) VALUES (
                %s, %s, %s, %s, %s, %s, %s, %s, %s, 'processed'
            )
        """
        params = (
            doc_id, user_id, document_name, document_type, description,
            file_path, file_size, file_type, is_confidential
        )
        
        db.execute_insert(query, params)
        
        # Create notification
        create_notification(
            user_id=user_id,
            type='document',
            title='Document Uploaded',
            message=f'Your document "{document_name}" has been uploaded successfully.',
            link='/documents'
        )
        
        return jsonify({
            'success': True,
            'message': 'Document uploaded successfully',
            'data': {'document_id': doc_id}
        }), 201
        
    except Exception as e:
        print(f"❌ Upload document error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/documents/share', methods=['POST'])
def share_document():
    """Share a document with another user"""
    try:
        data = request.json
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        
        if not token:
            return jsonify({'success': False, 'message': 'No token provided'}), 401
        
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        owner_id = decoded['userId']
        
        doc_id = data.get('document_id')
        user_email = data.get('user_email')
        access_type = data.get('access_type', 'view')
        message = data.get('message', '')
        
        # Find user by email
        users = db.execute_query("SELECT id FROM users WHERE email = %s", (user_email,))
        if not users or len(users) == 0:
            return jsonify({'success': False, 'message': 'User not found'}), 404
        
        shared_user_id = users[0]['id']
        
        # Check if document exists and belongs to user
        doc = db.execute_query(
            "SELECT id, document_name FROM documents WHERE id = %s AND user_id = %s",
            (doc_id, owner_id)
        )
        if not doc or len(doc) == 0:
            return jsonify({'success': False, 'message': 'Document not found'}), 404
        
        # Check if already shared
        existing = db.execute_query(
            "SELECT id FROM document_shares WHERE document_id = %s AND shared_with_user_id = %s",
            (doc_id, shared_user_id)
        )
        
        if existing and len(existing) > 0:
            return jsonify({'success': False, 'message': 'Document already shared with this user'}), 400
        
        # Share document
        share_id = str(uuid.uuid4())
        query = """
            INSERT INTO document_shares (id, document_id, shared_by_user_id, shared_with_user_id, access_type, message)
            VALUES (%s, %s, %s, %s, %s, %s)
        """
        db.execute_insert(query, (share_id, doc_id, owner_id, shared_user_id, access_type, message))
        
        # Create notification for shared user
        create_notification(
            user_id=shared_user_id,
            type='document',
            title='Document Shared',
            message=f'{decoded["email"]} shared "{doc[0]["document_name"]}" with you.',
            link='/documents'
        )
        
        return jsonify({
            'success': True,
            'message': 'Document shared successfully'
        })
        
    except Exception as e:
        print(f"❌ Share document error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/documents/download/<doc_id>', methods=['GET'])
def download_document(doc_id):
    """Download a document"""
    try:
        token = request.args.get('token')
        if not token:
            return jsonify({'success': False, 'message': 'No token provided'}), 401
        
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        user_id = decoded['userId']
        
        # Check if user has access
        doc = db.execute_query(
            "SELECT * FROM documents WHERE id = %s AND (user_id = %s OR id IN (SELECT document_id FROM document_shares WHERE document_id = %s AND shared_with_user_id = %s))",
            (doc_id, user_id, doc_id, user_id)
        )
        
        if not doc or len(doc) == 0:
            return jsonify({'success': False, 'message': 'Document not found'}), 404
        
        # Log access
        log_query = """
            INSERT INTO document_access_logs (id, document_id, accessed_by, access_type)
            VALUES (UUID(), %s, %s, 'download')
        """
        db.execute_insert(log_query, (doc_id, user_id))
        
        return sendfile (doc[0]['file_url'], as_attachment=True)
        
    except Exception as e:
        print(f"❌ Download document error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/documents/<doc_id>', methods=['DELETE'])
def delete_document(doc_id):
    """Delete a document (soft delete)"""
    try:
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not token:
            return jsonify({'success': False, 'message': 'No token provided'}), 401
        
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        user_id = decoded['userId']
        
        # Check if document belongs to user
        doc = db.execute_query(
            "SELECT id, file_url FROM documents WHERE id = %s AND user_id = %s",
            (doc_id, user_id)
        )
        if not doc or len(doc) == 0:
            return jsonify({'success': False, 'message': 'Document not found'}), 404
        
        # Soft delete (mark as archived)
        db.execute_insert(
            "UPDATE documents SET status = 'archived' WHERE id = %s",
            (doc_id,)
        )
        
        # Optionally delete physical file
        # if os.path.exists(doc[0]['file_url']):
        #     os.remove(doc[0]['file_url'])
        
        return jsonify({
            'success': True,
            'message': 'Document deleted successfully'
        })
        
    except Exception as e:
        print(f"❌ Delete document error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500


# ============================================
# API ROUTES - DEALS (CRUD)
# ============================================

@app.route('/api/deals/user/<user_id>', methods=['GET'])
def get_user_deals(user_id):
    """Get all deals for a user"""
    try:
        deals = db.execute_query("""
            SELECT * FROM investment_deals 
            WHERE investor_id = %s OR startup_id IN (SELECT id FROM startup_profiles WHERE user_id = %s)
            ORDER BY created_at DESC
        """, (user_id, user_id))
        
        return jsonify({'success': True, 'data': deals})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/deal/create', methods=['POST'])
def create_deal():
    """Create a new deal"""
    try:
        data = request.json
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        
        if not token:
            return jsonify({'success': False, 'message': 'No token provided'}), 401
        
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        user_id = decoded['userId']
        
        # Get user's startup
        startup = db.execute_query(
            "SELECT id FROM startup_profiles WHERE user_id = %s LIMIT 1",
            (user_id,)
        )
        
        startup_id = startup[0]['id'] if startup and len(startup) > 0 else None
        
        deal_id = str(uuid.uuid4())
        query = """
            INSERT INTO investment_deals (
                id, investor_id, startup_id, startup_name, industry,
                investment_amount, equity_percentage, valuation,
                deal_stage, deal_notes, terms
            ) VALUES (
                %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
            )
        """
        params = (
            deal_id,
            user_id,
            startup_id,
            data.get('startup_name'),
            data.get('industry'),
            data.get('investment_amount', 0),
            data.get('equity_percentage', 0),
            data.get('valuation'),
            data.get('deal_stage', 'discovery'),
            data.get('deal_notes'),
            json.dumps(data.get('terms')) if data.get('terms') else None
        )
        
        db.execute_insert(query, params)
        
        # Create notification
        create_notification(
            user_id=user_id,
            type='deal',
            title='New Deal Created',
            message=f'Deal for {data.get("startup_name")} has been created.',
            link='/deals'
        )
        
        return jsonify({
            'success': True,
            'message': 'Deal created successfully',
            'data': {'deal_id': deal_id}
        }), 201
        
    except Exception as e:
        print(f"❌ Create deal error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/deal/<deal_id>', methods=['GET'])
def get_deal(deal_id):
    """Get a single deal by ID"""
    try:
        deal = db.execute_query(
            "SELECT * FROM investment_deals WHERE id = %s",
            (deal_id,)
        )
        
        if deal and len(deal) > 0:
            # Parse terms if exists
            if deal[0]['terms'] and isinstance(deal[0]['terms'], str):
                try:
                    deal[0]['terms'] = json.loads(deal[0]['terms'])
                except:
                    pass
            return jsonify({'success': True, 'data': deal[0]})
        else:
            return jsonify({'success': False, 'message': 'Deal not found'}), 404
            
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/deal/<deal_id>', methods=['PUT'])
def update_deal(deal_id):
    """Update a deal"""
    try:
        data = request.json
        
        query = """
            UPDATE investment_deals SET
                startup_name = %s,
                industry = %s,
                investment_amount = %s,
                equity_percentage = %s,
                valuation = %s,
                deal_stage = %s,
                deal_notes = %s,
                terms = %s,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = %s
        """
        params = (
            data.get('startup_name'),
            data.get('industry'),
            data.get('investment_amount', 0),
            data.get('equity_percentage', 0),
            data.get('valuation'),
            data.get('deal_stage'),
            data.get('deal_notes'),
            json.dumps(data.get('terms')) if data.get('terms') else None,
            deal_id
        )
        
        db.execute_insert(query, params)
        
        return jsonify({
            'success': True,
            'message': 'Deal updated successfully'
        })
        
    except Exception as e:
        print(f"❌ Update deal error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/deal/<deal_id>', methods=['DELETE'])
def delete_deal(deal_id):
    """Delete a deal"""
    try:
        db.execute_insert(
            "DELETE FROM investment_deals WHERE id = %s",
            (deal_id,)
        )
        
        return jsonify({
            'success': True,
            'message': 'Deal deleted successfully'
        })
        
    except Exception as e:
        print(f"❌ Delete deal error: {e}")
        return jsonify({'success': False, 'message': str(e)}), 500

# ============================================
# RUN APP
# ============================================

if __name__ == '__main__':
    print("\n🚀 Starting Nexus Server...")
    print(f"📍 URL: http://localhost:5000")
    print(f"🔧 Debug Mode: ON")
    print("\nPress CTRL+C to stop\n")
    socketio.run(app, debug=True, host='0.0.0.0', port=5000)