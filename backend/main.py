from flask import Flask, request, jsonify
from flask_cors import CORS
import speech_recognition as sr
from datetime import datetime
import re
from collections import defaultdict

app = Flask(__name__)
CORS(app)  # Enable CORS for React frontend

# In-memory storage (use a database for production)
mentions_data = defaultdict(lambda: {"count": 0, "timestamps": [], "contexts": []})

# Target person to track
TARGET_PERSON = "Aria"  # Configurable
PRONOUNS = ["she", "her", "hers", "herself"]

class MentionTracker:
    def __init__(self, target_name, pronouns):
        self.target_name = target_name.lower()
        self.pronouns = [p.lower() for p in pronouns]
        
    def analyze_text(self, text):
        """Analyze text for mentions of target person"""
        text_lower = text.lower()
        sentences = re.split(r'[.!?]+', text)
        
        mentions = []
        
        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                continue
                
            # Direct name mention
            if self.target_name in sentence.lower():
                mentions.append({
                    "type": "direct",
                    "context": sentence,
                    "timestamp": datetime.now().isoformat()
                })
            
            # Pronoun mention (simple heuristic: if target mentioned recently)
            elif any(pronoun in sentence.lower().split() for pronoun in self.pronouns):
                mentions.append({
                    "type": "pronoun",
                    "context": sentence,
                    "timestamp": datetime.now().isoformat()
                })
        
        return mentions

tracker = MentionTracker(TARGET_PERSON, PRONOUNS)

@app.route('/api/config', methods=['GET'])
def get_config():
    """Get current tracker configuration"""
    return jsonify({
        "target_person": TARGET_PERSON,
        "pronouns": PRONOUNS
    })

@app.route('/api/config', methods=['POST'])
def update_config():
    """Update tracker configuration"""
    global TARGET_PERSON, PRONOUNS, tracker
    data = request.json
    
    TARGET_PERSON = data.get('target_person', TARGET_PERSON)
    PRONOUNS = data.get('pronouns', PRONOUNS)
    tracker = MentionTracker(TARGET_PERSON, PRONOUNS)
    
    return jsonify({
        "success": True,
        "target_person": TARGET_PERSON,
        "pronouns": PRONOUNS
    })

@app.route('/api/analyze_audio', methods=['POST'])
def analyze_audio():
    """Capture audio and analyze for mentions"""
    recognizer = sr.Recognizer()
    
    try:
        # Use microphone as source
        with sr.Microphone() as source:
            recognizer.adjust_for_ambient_noise(source, duration=0.5)
            audio = recognizer.listen(source, timeout=5)
        
        # Convert speech to text
        text = recognizer.recognize_google(audio)
        
        # Analyze for mentions
        mentions = tracker.analyze_text(text)
        
        # Store mentions
        if mentions:
            for mention in mentions:
                mentions_data[TARGET_PERSON]["count"] += 1
                mentions_data[TARGET_PERSON]["timestamps"].append(mention["timestamp"])
                mentions_data[TARGET_PERSON]["contexts"].append(mention["context"])
        
        return jsonify({
            "success": True,
            "transcription": text,
            "mentions": mentions,
            "total_count": mentions_data[TARGET_PERSON]["count"]
        })
    
    except sr.UnknownValueError:
        return jsonify({"success": False, "error": "Could not understand audio"})
    except sr.RequestError as e:
        return jsonify({"success": False, "error": f"API error: {str(e)}"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)})

@app.route('/api/analyze_text', methods=['POST'])
def analyze_text():
    """Analyze text input for mentions"""
    data = request.json
    text = data.get('text', '')
    
    mentions = tracker.analyze_text(text)
    
    # Store mentions
    if mentions:
        for mention in mentions:
            mentions_data[TARGET_PERSON]["count"] += 1
            mentions_data[TARGET_PERSON]["timestamps"].append(mention["timestamp"])
            mentions_data[TARGET_PERSON]["contexts"].append(mention["context"])
    
    return jsonify({
        "success": True,
        "mentions": mentions,
        "total_count": mentions_data[TARGET_PERSON]["count"]
    })

@app.route('/api/stats', methods=['GET'])
def get_stats():
    """Get mention statistics"""
    return jsonify({
        "target_person": TARGET_PERSON,
        "total_mentions": mentions_data[TARGET_PERSON]["count"],
        "recent_contexts": mentions_data[TARGET_PERSON]["contexts"][-20:],
        "timestamps": mentions_data[TARGET_PERSON]["timestamps"][-20:]
    })

@app.route('/api/reset', methods=['POST'])
def reset_data():
    """Reset all tracking data"""
    mentions_data.clear()
    return jsonify({"success": True, "message": "Data reset"})

if __name__ == '__main__':
    app.run(debug=True, port=5000)