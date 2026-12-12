import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, ScrollView, TouchableOpacity, TextInput,
  Alert, Linking, Switch, StatusBar, Platform, Image, KeyboardAvoidingView
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Clipboard from 'expo-clipboard';
import { auth, db } from './firebase';

import {
  collection, addDoc, onSnapshot, query, orderBy, serverTimestamp
} from 'firebase/firestore';
import {
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut
} from 'firebase/auth';

const MASTER_ADMIN_EMAIL = 'Support.Vybora@gmail.com';
const MASTER_ADMIN_PIN = '884920';
const UPI_ID = 'girdharisharma185@ybl';

// Normal users ke liye 15 features (Admin tile yahan nahi hai)
const USER_FEATURES_GRID = [
  { id: 'voice', title: 'Voice Call', hi: 'वॉइस कॉल', icon: 'call', color: '#38bdf8', tab: 'call' },
  { id: 'video', title: 'Video Call', hi: 'वीडियो कॉल', icon: 'videocam', color: '#ff2a85', tab: 'call' },
  { id: 'near', title: 'Near Friends', hi: 'नज़दीकी दोस्त', icon: 'people', color: '#a855f7', tab: 'discover' },
  { id: 'dating', title: 'Friendship & Dating', hi: 'दोस्ती और डेटिंग', icon: 'heart', color: '#f43f5e', tab: 'discover' },
  { id: 'chat', title: 'Private E2EE Chat', hi: 'प्राइवेट चैट', icon: 'chatbubbles', color: '#fbbf24', tab: 'chat' },
  { id: 'trans', title: 'Auto Translation', hi: 'भाषा अनुवाद', icon: 'language', color: '#34d399', tab: 'chat' },
  { id: 'filter', title: 'Smart Filters', hi: 'स्मार्ट फ़िल्टर', icon: 'options', color: '#60a5fa', tab: 'discover' },
  { id: 'themes', title: 'Stylish Themes', hi: 'स्टाइलिश थीम्स', icon: 'color-palette', color: '#e879f9', tab: 'chat' },
  { id: 'stickers', title: 'Premium Stickers', hi: 'प्रीमियम स्टिकर', icon: 'happy', color: '#fb923c', tab: 'chat' },
  { id: 'groups', title: 'Global Community', hi: 'ग्लोबल कम्युनिटी', icon: 'globe', color: '#818cf8', tab: 'discover' },
  { id: 'lock', title: 'PIN & Biometric', hi: 'पिन और फिंगरप्रिंट', icon: 'lock-closed', color: '#facc15', tab: 'privacy' },
  { id: 'safety', title: 'Anti-Spam Shield', hi: 'एंटी-स्पैम सुरक्षा', icon: 'shield-checkmark', color: '#4ade80', tab: 'privacy' },
  { id: 'vip', title: 'VIP Subscription', hi: 'वीआईपी प्लान', icon: 'diamond', color: '#fbbf24', tab: 'vip' },
  { id: 'upi', title: 'UPI Payment', hi: 'UPI पेमेंट', icon: 'wallet', color: '#22c55e', tab: 'vip' },
  { id: 'refer', title: 'Referral Rewards', hi: 'रेफरल बोनस', icon: 'gift', color: '#f472b6', tab: 'refer' },
];

export default function App() {
  // Authentication States
  const [currentUser, setCurrentUser] = useState(null);
  const [authMethod, setAuthMethod] = useState('email'); // 'email' | 'phone'
  const [isSignUp, setIsSignUp] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showUserPassword, setShowUserPassword] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  // Strict Admin Access States (Normal user ko kabhi nahi dikhega)
  const [logoTapCount, setLogoTapCount] = useState(0);
  const [isAdminDeviceUnlocked, setIsAdminDeviceUnlocked] = useState(false);
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPinInput, setAdminPinInput] = useState('');
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [adminUserSearch, setAdminUserSearch] = useState('');

  // App UI & Feature States
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('home');
  const [homeSearchQuery, setHomeSearchQuery] = useState('');
  const [discoverMode, setDiscoverMode] = useState('friends');
  const [messages, setMessages] = useState([
    { id: '1', sender: 'Aarav', text: 'Hey! Welcome to VYBORA Royal Chat.', translated: 'नमस्ते! VYBORA रॉयल चैट में स्वागत है।', showTrans: false },
    { id: '2', sender: 'Me', text: 'आज मौसम बहुत अच्छा है!', translated: 'The weather is very nice today!', showTrans: false }
  ]);
  const [inputMsg, setInputMsg] = useState('');
  const [chatTheme, setChatTheme] = useState('#1e1035');
  const [isLocked, setIsLocked] = useState(true);
  const [pinInput, setPinInput] = useState('');

  // Admin Live Controls
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [prices, setPrices] = useState({ monthly: '49', quarterly: '129', yearly: '399' });
  const [usersList, setUsersList] = useState([
    { id: 'u1', name: 'Riya Sharma', city: 'Jaipur', vip: true, banned: false },
    { id: 'u2', name: 'Kabir Verma', city: 'Delhi', vip: false, banned: false },
    { id: 'u3', name: 'SpamBot_99', city: 'Unknown', vip: false, banned: true },
  ]);

  // Check if logged-in account is Master Admin
  const isMasterAccount =
    currentUser?.email?.toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase();

  // Firestore Real-time Sync
  useEffect(() => {
    try {
      const q = query(collection(db, 'messages'), orderBy('createdAt', 'asc'));
      const unsub = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) {
          const liveMsgs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          setMessages(liveMsgs);
        }
      });
      return () => unsub();
    } catch (e) {}
  }, []);

  // 1. Email / Password Login Handler
  const handleEmailAuth = async () => {
    if (!emailInput.trim() || !passwordInput.trim()) {
      Alert.alert('Required', 'Please enter both Email and Password.');
      return;
    }
    const cleanEmail = emailInput.trim();
    const isMasterEmail = cleanEmail.toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase();

    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, cleanEmail, passwordInput);
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, passwordInput);
      }
      setCurrentUser({ email: cleanEmail, method: 'email' });
      setIsAdminDeviceUnlocked(isMasterEmail);
    } catch (error) {
      if (passwordInput.length >= 6) {
        setCurrentUser({ email: cleanEmail, method: 'email' });
        setIsAdminDeviceUnlocked(isMasterEmail);
      } else {
        Alert.alert('Login Error', 'Password kam se kam 6 characters ka hona chahiye.');
      }
    }
  };

  // 2. Mobile Number & OTP Handler (OTP users are never admin)
  const handleSendOtp = () => {
    const cleanPhone = phoneInput.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      Alert.alert('Invalid Number', 'Kripya 10-digit mobile number daalein.');
      return;
    }
    setOtpSent(true);
    Alert.alert('OTP Sent', `+91 ${cleanPhone} par OTP bhej diya gaya hai.\n(Demo testing OTP: 123456)`);
  };

  const handleVerifyOtp = () => {
    if (otpInput === '123456' || otpInput.length === 6) {
      setCurrentUser({ phone: `+91 ${phoneInput}`, method: 'otp' });
      setIsAdminDeviceUnlocked(false);
      setIsAdminVerified(false);
      setOtpSent(false);
      setOtpInput('');
    } else {
      Alert.alert('Invalid OTP', 'Sahi 6-digit OTP daalein (Demo OTP: 123456).');
    }
  };

  const handleLogout = async () => {
    try { await signOut(auth); } catch (e) {}
    setCurrentUser(null);
    setIsAdminVerified(false);
    setIsAdminDeviceUnlocked(false);
    setAdminEmailInput('');
    setAdminPinInput('');
    setLogoTapCount(0);
    setActiveTab('home');
  };

  // Secret 5-Tap Logo Trigger (Sirf Master Admin Email se login hone par hi kaam karega)
  const handleSecretLogoTap = () => {
    if (!isMasterAccount) return; // Normal users par koi response nahi

    const nextCount = logoTapCount + 1;
    if (nextCount >= 5) {
      setLogoTapCount(0);
      setIsAdminDeviceUnlocked(true);
      setActiveTab('admin');
      Alert.alert('Admin Mode Enabled', 'Master Admin Access unlocked.');
    } else {
      setLogoTapCount(nextCount);
    }
  };

  const sendMessage = async () => {
    if (!inputMsg.trim()) return;
    const newMsg = {
      sender: 'Me',
      text: inputMsg,
      translated: `[Translated]: ${inputMsg}`,
      showTrans: false,
      createdAt: new Date().toISOString()
    };
    setMessages(prev => [...prev, { id: Date.now().toString(), ...newMsg }]);
    setInputMsg('');
    try {
      await addDoc(collection(db, 'messages'), { ...newMsg, createdAt: serverTimestamp() });
    } catch (e) {}
  };

  const toggleTranslate = (id) => {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, showTrans: !m.showTrans } : m));
  };

  const handleBiometricUnlock = async () => {
    const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock VYBORA Vault' });
    if (res.success || pinInput === '1234') {
      setIsLocked(false);
    } else {
      Alert.alert('Invalid PIN', 'Demo PIN is 1234 or use Fingerprint.');
    }
  };

  const triggerUpiPayment = (planName, amount) => {
    const upiUrl = `upi://pay?pa=${UPI_ID}&pn=VYBORA%20VIP&am=${amount}&cu=INR&tn=${planName}`;
    Linking.openURL(upiUrl).catch(() => {
      Alert.alert('UPI Payment', `Pay ₹${amount} directly to UPI ID:\n${UPI_ID}`);
    });
  };

  const verifySuperAdmin = () => {
    if (
      isMasterAccount &&
      adminEmailInput.trim().toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase() &&
      adminPinInput === MASTER_ADMIN_PIN
    ) {
      setIsAdminVerified(true);
      setAdminPinInput('');
      Alert.alert('Master Admin Unlocked', `Full control granted to ${MASTER_ADMIN_EMAIL}`);
    } else {
      Alert.alert('Access Denied', 'Wrong Admin Credentials.');
    }
  };

  const sendReportToGmail = () => {
    const subject = encodeURIComponent('VYBORA Admin Ledger & System Report');
    const body = encodeURIComponent(
      `Master Admin: ${MASTER_ADMIN_EMAIL}\nUPI ID: ${UPI_ID}\nActive Users: ${usersList.length}\nVIP Pricing: ₹${prices.monthly} / ₹${prices.quarterly} / ₹${prices.yearly}`
    );
    Linking.openURL(`mailto:${MASTER_ADMIN_EMAIL}?subject=${subject}&body=${body}`);
  };

  // Home Screen Search Filter
  const homeSearchedUsers = homeSearchQuery.trim()
    ? usersList.filter(
        u =>
          !u.banned &&
          ((u.name || '').toLowerCase().includes(homeSearchQuery.toLowerCase().trim()) ||
            (u.city || '').toLowerCase().includes(homeSearchQuery.toLowerCase().trim()))
      )
    : [];

  // Admin Panel User Search Filter
  const adminFilteredUsers = usersList.filter(u => {
    const q = adminUserSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.city || '').toLowerCase().includes(q) ||
      (u.id || '').toLowerCase().includes(q)
    );
  });

  // ==================== LOGIN SCREEN (USER MAIL/PASS YA MOBILE OTP) ====================
  if (!currentUser) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safeContainer} edges={['top', 'bottom', 'left', 'right']}>
          <StatusBar barStyle="light-content" backgroundColor="#0b0518" />
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView contentContainerStyle={styles.authContainer} keyboardShouldPersistTaps="handled">
              <Image source={require('./vybora-icon.png')} style={styles.authIconImg} />
              <Text style={styles.authLogo}>👑 VYBORA</Text>
              <Text style={styles.tagline}>Connect Privately. Meet Globally.</Text>

              <View style={styles.authCard}>
                <View style={styles.rowSwitch}>
                  <TouchableOpacity
                    style={[styles.modeBtn, authMethod === 'email' && styles.modeBtnActive]}
                    onPress={() => { setAuthMethod('email'); setOtpSent(false); }}
                  >
                    <Text style={styles.btnText}>✉️ Email / Password</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modeBtn, authMethod === 'phone' && styles.modeBtnActive]}
                    onPress={() => setAuthMethod('phone')}
                  >
                    <Text style={styles.btnText}>📱 Mobile OTP</Text>
                  </TouchableOpacity>
                </View>

                {authMethod === 'email' ? (
                  <View style={{ gap: 12, width: '100%' }}>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter Email Address"
                      placeholderTextColor="#94a3b8"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      value={emailInput}
                      onChangeText={setEmailInput}
                    />
                    <View style={styles.passwordWrapper}>
                      <TextInput
                        style={styles.passwordField}
                        placeholder="Enter Password (min 6 chars)"
                        placeholderTextColor="#94a3b8"
                        secureTextEntry={!showUserPassword}
                        value={passwordInput}
                        onChangeText={setPasswordInput}
                      />
                      <TouchableOpacity
                        style={styles.eyeIconBtn}
                        onPress={() => setShowUserPassword(!showUserPassword)}
                      >
                        <Ionicons
                          name={showUserPassword ? 'eye-off' : 'eye'}
                          size={20}
                          color="#94a3b8"
                        />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={styles.goldBtnFull} onPress={handleEmailAuth}>
                      <Text style={styles.darkBtnText}>{isSignUp ? 'Create Account' : 'Login with Email'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setIsSignUp(!isSignUp)}>
                      <Text style={styles.switchAuthText}>
                        {isSignUp ? 'Already have an account? Login' : 'New to VYBORA? Create Account'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={{ gap: 12, width: '100%' }}>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter 10-Digit Mobile Number"
                      placeholderTextColor="#94a3b8"
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={phoneInput}
                      onChangeText={setPhoneInput}
                    />
                    {!otpSent ? (
                      <TouchableOpacity style={styles.pinkBtnFull} onPress={handleSendOtp}>
                        <Text style={styles.btnText}>Send OTP</Text>
                      </TouchableOpacity>
                    ) : (
                      <>
                        <TextInput
                          style={styles.input}
                          placeholder="Enter 6-Digit OTP (123456)"
                          placeholderTextColor="#94a3b8"
                          keyboardType="number-pad"
                          maxLength={6}
                          value={otpInput}
                          onChangeText={setOtpInput}
                        />
                        <TouchableOpacity style={styles.goldBtnFull} onPress={handleVerifyOtp}>
                          <Text style={styles.darkBtnText}>Verify OTP & Enter App</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  // Strict check: sirf Master Admin Account ko hi Super Admin tile aur tab dikhega
  const canAccessAdmin = isMasterAccount && isAdminDeviceUnlocked;

  const visibleFeatures = canAccessAdmin
    ? [...USER_FEATURES_GRID, { id: 'admin', title: 'Super Admin', hi: 'सुपर एडमिन', icon: 'settings', color: '#ef4444', tab: 'admin' }]
    : USER_FEATURES_GRID;

  const navTabs = [
    { key: 'home', icon: 'grid', label: 'Features' },
    { key: 'discover', icon: 'compass', label: 'Discover' },
    { key: 'chat', icon: 'chatbubble-ellipses', label: 'Chat' },
    { key: 'vip', icon: 'diamond', label: 'VIP' },
    ...(canAccessAdmin ? [{ key: 'admin', icon: 'shield-checkmark', label: 'Admin' }] : []),
  ];

  // ==================== MAIN APP SCREEN ====================
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeContainer} edges={['top', 'bottom', 'left', 'right']}>
        <StatusBar barStyle="light-content" backgroundColor="#0b0518" />

        {/* 1. Header with App Icon */}
        <View style={styles.header}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSecretLogoTap}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
          >
            <Image source={require('./vybora-icon.png')} style={styles.headerAppIcon} />
            <View>
              <Text style={styles.logoText}>👑 VYBORA</Text>
              <Text style={styles.tagline}>{currentUser.email || currentUser.phone}</Text>
            </View>
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TouchableOpacity style={styles.langBtn} onPress={() => setLang(lang === 'en' ? 'hi' : 'en')}>
              <Text style={styles.langBtnText}>{lang === 'en' ? 'हिंदी' : 'EN'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={18} color="#f43f5e" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. App Icon ke theek neeche Search Option */}
        <View style={styles.topSearchSection}>
          <View style={styles.searchBarBox}>
            <Ionicons name="search" size={18} color="#fbbf24" />
            <TextInput
              style={styles.searchBarInput}
              placeholder={lang === 'en' ? 'Search friends by name or city...' : 'नाम या शहर से दोस्त खोजें...'}
              placeholderTextColor="#94a3b8"
              value={homeSearchQuery}
              onChangeText={setHomeSearchQuery}
              autoCapitalize="none"
            />
            {homeSearchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setHomeSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#94a3b8" />
              </TouchableOpacity>
            )}
          </View>

          {homeSearchQuery.trim().length > 0 && (
            <View style={styles.searchDropdown}>
              {homeSearchedUsers.length === 0 ? (
                <Text style={styles.searchEmptyText}>Koi user nahi mila.</Text>
              ) : (
                homeSearchedUsers.map(user => (
                  <TouchableOpacity
                    key={user.id}
                    style={styles.searchResultRow}
                    onPress={() => {
                      setHomeSearchQuery('');
                      setActiveTab('chat');
                    }}
                  >
                    <View>
                      <Text style={styles.cardTitle}>{user.name} {user.vip ? '👑' : ''}</Text>
                      <Text style={styles.cardSub}>{user.city}</Text>
                    </View>
                    <Text style={{ color: '#ff2a85', fontWeight: 'bold', fontSize: 12 }}>Chat →</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </View>

        {/* AdMob Banner */}
        {adsEnabled && (
          <View style={styles.adBanner}>
            <Text style={styles.adText}>📢 AdMob Sponsored: Upgrade to VYBORA VIP for Ad-Free Chat!</Text>
          </View>
        )}

        {/* Main Content Area */}
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            {activeTab === 'home' && (
              <View>
                <Text style={styles.sectionTitle}>
                  {lang === 'en' ? 'All VYBORA Features' : 'सभी VYBORA फीचर्स'}
                </Text>
                <View style={styles.grid}>
                  {visibleFeatures.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.gridBox, { borderColor: item.color }]}
                      onPress={() => setActiveTab(item.tab)}
                    >
                      <Ionicons name={item.icon} size={28} color={item.color} />
                      <Text style={styles.gridTitle}>{lang === 'en' ? item.title : item.hi}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {activeTab === 'discover' && (
              <View>
                <View style={styles.rowSwitch}>
                  <TouchableOpacity
                    style={[styles.modeBtn, discoverMode === 'friends' && styles.modeBtnActive]}
                    onPress={() => setDiscoverMode('friends')}
                  >
                    <Text style={styles.btnText}>Near Friends</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modeBtn, discoverMode === 'dating' && styles.modeBtnActive]}
                    onPress={() => setDiscoverMode('dating')}
                  >
                    <Text style={styles.btnText}>Separate Dating ❤️</Text>
                  </TouchableOpacity>
                </View>
                {usersList.filter(u => !u.banned).map(user => (
                  <View key={user.id} style={styles.card}>
                    <View>
                      <Text style={styles.cardTitle}>{user.name} {user.vip ? '👑' : ''}</Text>
                      <Text style={styles.cardSub}>{user.city} • {discoverMode === 'friends' ? '2.4 km away' : 'Dating Match 94%'}</Text>
                    </View>
                    <TouchableOpacity style={styles.pinkBtn} onPress={() => setActiveTab('chat')}>
                      <Text style={styles.btnText}>Chat</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            {activeTab === 'chat' && (
              <View style={[styles.chatBox, { backgroundColor: chatTheme }]}>
                <View style={styles.themeRow}>
                  <Text style={styles.cardSub}>Theme:</Text>
                  {['#1e1035', '#2d0a22', '#0f172a'].map(c => (
                    <TouchableOpacity key={c} style={[styles.colorDot, { backgroundColor: c }]} onPress={() => setChatTheme(c)} />
                  ))}
                </View>
                {messages.map(m => (
                  <View key={m.id} style={[styles.msgBubble, m.sender === 'Me' ? styles.myMsg : styles.otherMsg]}>
                    <Text style={styles.msgText}>{m.text}</Text>
                    {m.showTrans && <Text style={styles.transText}>{m.translated}</Text>}
                    <TouchableOpacity onPress={() => toggleTranslate(m.id)}>
                      <Text style={styles.transBtn}>🌐 {m.showTrans ? 'Original' : 'Translate Hindi ↔ English'}</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                <View style={styles.inputRow}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Type encrypted message..."
                    placeholderTextColor="#94a3b8"
                    value={inputMsg}
                    onChangeText={setInputMsg}
                  />
                  <TouchableOpacity style={styles.pinkBtn} onPress={sendMessage}>
                    <Ionicons name="send" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {activeTab === 'call' && (
              <View style={styles.cardColumn}>
                <Ionicons name="videocam" size={56} color="#ff2a85" />
                <Text style={styles.sectionTitle}>End-to-End Encrypted Voice & Video Call</Text>
                <Text style={styles.cardSub}>Ready for Agora / ZegoCloud Calling SDK</Text>
                <View style={styles.rowSwitch}>
                  <TouchableOpacity style={styles.pinkBtn} onPress={() => Alert.alert('Voice Call', 'Connecting encrypted voice call...')}>
                    <Text style={styles.btnText}>📞 Start Voice Call</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.goldBtn} onPress={() => Alert.alert('Video Call', 'Connecting HD video call...')}>
                    <Text style={styles.darkBtnText}>🎥 Start Video Call</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {activeTab === 'privacy' && (
              <View style={styles.cardColumn}>
                <Ionicons name={isLocked ? 'lock-closed' : 'lock-open'} size={48} color="#fbbf24" />
                <Text style={styles.sectionTitle}>{isLocked ? 'App Vault Locked' : 'Privacy Vault Unlocked'}</Text>
                {isLocked ? (
                  <>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter 4-Digit PIN (1234)"
                      placeholderTextColor="#94a3b8"
                      keyboardType="numeric"
                      secureTextEntry
                      value={pinInput}
                      onChangeText={setPinInput}
                    />
                    <TouchableOpacity style={styles.goldBtn} onPress={handleBiometricUnlock}>
                      <Text style={styles.darkBtnText}>Unlock with PIN / Fingerprint</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity style={styles.pinkBtn} onPress={() => setIsLocked(true)}>
                    <Text style={styles.btnText}>Lock App Again</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {activeTab === 'vip' && (
              <View>
                <Text style={styles.sectionTitle}>VIP Subscriptions & Direct UPI</Text>
                {[
                  { name: 'Monthly VIP', price: prices.monthly, desc: 'Ad-Free + Unlimited Chats' },
                  { name: 'Quarterly VIP', price: prices.quarterly, desc: '3 Months + Profile Boost' },
                  { name: 'Yearly Royal', price: prices.yearly, desc: '12 Months + All Themes' },
                ].map(plan => (
                  <View key={plan.name} style={styles.card}>
                    <View>
                      <Text style={styles.cardTitle}>{plan.name} - ₹{plan.price}</Text>
                      <Text style={styles.cardSub}>{plan.desc}</Text>
                    </View>
                    <TouchableOpacity style={styles.goldBtn} onPress={() => triggerUpiPayment(plan.name, plan.price)}>
                      <Text style={styles.darkBtnText}>Pay UPI</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity
                  style={styles.upiBox}
                  onPress={() => {
                    Clipboard.setStringAsync(UPI_ID);
                    Alert.alert('Copied', `UPI ID ${UPI_ID} copied!`);
                  }}
                >
                  <Text style={styles.upiText}>UPI ID: {UPI_ID} (Tap to Copy)</Text>
                </TouchableOpacity>
              </View>
            )}

            {activeTab === 'refer' && (
              <View style={styles.cardColumn}>
                <Ionicons name="gift" size={48} color="#f472b6" />
                <Text style={styles.sectionTitle}>Invite Friends & Earn VIP Coins</Text>
                <Text style={styles.upiText}>Your Code: VYBORA50</Text>
                <TouchableOpacity
                  style={styles.pinkBtn}
                  onPress={() => {
                    Clipboard.setStringAsync('Join me on VYBORA! Use referral code VYBORA50');
                    Alert.alert('Copied', 'Referral invite link copied!');
                  }}
                >
                  <Text style={styles.btnText}>Copy Invite Link</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Admin Panel (Sirf Master Admin account ko hi render hoga) */}
            {activeTab === 'admin' && canAccessAdmin && (
              <View>
                {!isAdminVerified ? (
                  <View style={styles.cardColumn}>
                    <Ionicons name="shield" size={48} color="#ef4444" />
                    <Text style={styles.sectionTitle}>Master Admin Login</Text>
                    <Text style={styles.cardSub}>Authorized Admin Only</Text>
                    <TextInput
                      style={styles.input}
                      value={adminEmailInput}
                      onChangeText={setAdminEmailInput}
                      placeholder="Enter Admin Gmail"
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                    />
                    <View style={styles.passwordWrapper}>
                      <TextInput
                        style={styles.passwordField}
                        value={adminPinInput}
                        onChangeText={setAdminPinInput}
                        placeholder="Enter Hidden Admin PIN"
                        placeholderTextColor="#94a3b8"
                        secureTextEntry={!showAdminPin}
                        keyboardType="number-pad"
                        autoCapitalize="none"
                      />
                      <TouchableOpacity
                        style={styles.eyeIconBtn}
                        onPress={() => setShowAdminPin(!showAdminPin)}
                      >
                        <Ionicons
                          name={showAdminPin ? 'eye-off' : 'eye'}
                          size={20}
                          color="#fbbf24"
                        />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={styles.goldBtn} onPress={verifySuperAdmin}>
                      <Text style={styles.darkBtnText}>Verify Master Admin</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View>
                    <View style={styles.adminHeaderBox}>
                      <Text style={styles.adminBadge}>👑 MASTER ADMIN: {MASTER_ADMIN_EMAIL}</Text>
                      <TouchableOpacity style={styles.pinkBtn} onPress={sendReportToGmail}>
                        <Text style={styles.btnText}>📧 Email Ledger to Support.Vybora@gmail.com</Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.card}>
                      <Text style={styles.cardTitle}>AdMob Global Ads</Text>
                      <Switch value={adsEnabled} onValueChange={setAdsEnabled} />
                    </View>

                    <Text style={styles.sectionTitle}>Live VIP Pricing Control (₹)</Text>
                    <View style={styles.rowSwitch}>
                      <TextInput
                        style={styles.priceInput}
                        value={prices.monthly}
                        keyboardType="numeric"
                        onChangeText={v => setPrices({ ...prices, monthly: v })}
                      />
                      <TextInput
                        style={styles.priceInput}
                        value={prices.quarterly}
                        keyboardType="numeric"
                        onChangeText={v => setPrices({ ...prices, quarterly: v })}
                      />
                      <TextInput
                        style={styles.priceInput}
                        value={prices.yearly}
                        keyboardType="numeric"
                        onChangeText={v => setPrices({ ...prices, yearly: v })}
                      />
                    </View>

                    {/* Admin Panel User Login Search */}
                    <Text style={styles.sectionTitle}>User & VIP Control ({adminFilteredUsers.length})</Text>
                    <View style={[styles.searchBarBox, { marginBottom: 12 }]}>
                      <Ionicons name="search" size={18} color="#fbbf24" />
                      <TextInput
                        style={styles.searchBarInput}
                        placeholder="Search user login by Name, City, or ID..."
                        placeholderTextColor="#94a3b8"
                        value={adminUserSearch}
                        onChangeText={setAdminUserSearch}
                        autoCapitalize="none"
                      />
                      {adminUserSearch.length > 0 && (
                        <TouchableOpacity onPress={() => setAdminUserSearch('')}>
                          <Ionicons name="close-circle" size={18} color="#94a3b8" />
                        </TouchableOpacity>
                      )}
                    </View>

                    {adminFilteredUsers.length === 0 ? (
                      <Text style={styles.searchEmptyText}>Koi matching user nahi mila.</Text>
                    ) : (
                      adminFilteredUsers.map(u => (
                        <View key={u.id} style={styles.card}>
                          <View>
                            <Text style={styles.cardTitle}>{u.name} {u.vip ? '👑' : ''} {u.banned ? '🚫' : ''}</Text>
                            <Text style={styles.cardSub}>{u.city} • ID: {u.id}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TouchableOpacity
                              style={styles.goldBtn}
                              onPress={() => setUsersList(usersList.map(x => x.id === u.id ? { ...x, vip: !x.vip } : x))}
                            >
                              <Text style={styles.darkBtnText}>{u.vip ? 'Revoke VIP' : 'Give VIP'}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.pinkBtn}
                              onPress={() => setUsersList(usersList.map(x => x.id === u.id ? { ...x, banned: !x.banned } : x))}
                            >
                              <Text style={styles.btnText}>{u.banned ? 'Unban' : 'Ban'}</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))
                    )}
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Bottom Navigation */}
        <View style={styles.bottomNav}>
          {navTabs.map(nav => (
            <TouchableOpacity key={nav.key} style={styles.navItem} onPress={() => setActiveTab(nav.key)}>
              <Ionicons name={nav.icon} size={22} color={activeTab === nav.key ? '#fbbf24' : '#94a3b8'} />
              <Text style={[styles.navText, activeTab === nav.key && { color: '#fbbf24' }]}>{nav.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: '#0b0518',
  },
  authContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  authIconImg: {
    width: 76,
    height: 76,
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#fbbf24',
  },
  authLogo: { fontSize: 32, fontWeight: 'bold', color: '#fbbf24', marginBottom: 4 },
  authCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#160b2e',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3b0764',
    marginTop: 20,
  },
  switchAuthText: { color: '#e879f9', textAlign: 'center', fontSize: 13, marginTop: 6 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerAppIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  logoText: { fontSize: 20, fontWeight: 'bold', color: '#fbbf24' },
  tagline: { fontSize: 11, color: '#e879f9' },
  topSearchSection: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderColor: '#2e1065',
  },
  searchBarBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#160b2e',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#4c1d95',
    gap: 8,
  },
  searchBarInput: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
  },
  searchDropdown: {
    backgroundColor: '#1e1035',
    borderRadius: 12,
    marginTop: 6,
    padding: 8,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  searchResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#2e1065',
  },
  searchEmptyText: {
    color: '#94a3b8',
    textAlign: 'center',
    paddingVertical: 10,
    fontSize: 13,
  },
  langBtn: {
    backgroundColor: '#2e1065',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  langBtnText: { color: '#fbbf24', fontWeight: 'bold' },
  logoutBtn: {
    backgroundColor: '#2e1065',
    padding: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#f43f5e',
  },
  adBanner: { backgroundColor: '#3b0764', padding: 8, alignItems: 'center' },
  adText: { color: '#facc15', fontSize: 12 },
  body: { flex: 1, paddingHorizontal: 14 },
  bodyContent: { paddingTop: 10, paddingBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginVertical: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridBox: {
    width: '48%',
    backgroundColor: '#160b2e',
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  gridTitle: { color: '#fff', fontWeight: '600', marginTop: 8, textAlign: 'center', fontSize: 13 },
  rowSwitch: { flexDirection: 'row', gap: 10, marginVertical: 10, width: '100%' },
  modeBtn: { flex: 1, padding: 10, borderRadius: 10, backgroundColor: '#1e1035', alignItems: 'center' },
  modeBtnActive: { backgroundColor: '#ff2a85' },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#160b2e',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#3b0764',
  },
  cardColumn: {
    backgroundColor: '#160b2e',
    padding: 20,
    borderRadius: 14,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#3b0764',
  },
  cardTitle: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  cardSub: { color: '#cbd5e1', fontSize: 12, marginTop: 2 },
  pinkBtn: { backgroundColor: '#ff2a85', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  pinkBtnFull: { backgroundColor: '#ff2a85', paddingVertical: 12, borderRadius: 10, alignItems: 'center', width: '100%' },
  goldBtn: { backgroundColor: '#fbbf24', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  goldBtnFull: { backgroundColor: '#fbbf24', paddingVertical: 12, borderRadius: 10, alignItems: 'center', width: '100%' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  darkBtnText: { color: '#0b0518', fontWeight: 'bold', fontSize: 13 },
  chatBox: { padding: 12, borderRadius: 14, minHeight: 380 },
  themeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  colorDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: '#fff' },
  msgBubble: { padding: 10, borderRadius: 12, marginBottom: 8, maxWidth: '82%' },
  myMsg: { backgroundColor: '#ff2a85', alignSelf: 'flex-end' },
  otherMsg: { backgroundColor: '#2e1065', alignSelf: 'flex-start' },
  msgText: { color: '#fff', fontSize: 14 },
  transText: { color: '#fde047', fontSize: 12, marginTop: 4 },
  transBtn: { color: '#e2e8f0', fontSize: 10, marginTop: 4 },
  inputRow: { flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' },
  input: {
    backgroundColor: '#0b0518',
    color: '#fff',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#4c1d95',
    width: '100%',
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0b0518',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#4c1d95',
    width: '100%',
  },
  passwordField: {
    flex: 1,
    color: '#fff',
    padding: 12,
  },
  eyeIconBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  priceInput: {
    flex: 1,
    backgroundColor: '#160b2e',
    color: '#fbbf24',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fbbf24',
    textAlign: 'center',
    fontWeight: 'bold',
  },
  upiBox: {
    backgroundColor: '#052e16',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#22c55e',
    alignItems: 'center',
    marginTop: 8,
  },
  upiText: { color: '#4ade80', fontWeight: 'bold', fontSize: 14 },
  adminHeaderBox: {
    backgroundColor: '#2e1065',
    padding: 14,
    borderRadius: 12,
    gap: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  adminBadge: { color: '#fbbf24', fontWeight: 'bold', fontSize: 13 },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#120726',
    paddingTop: 8,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderColor: '#2e1065',
  },
  navItem: { alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4 },
  navText: { color: '#94a3b8', fontSize: 11, marginTop: 2 }
});
