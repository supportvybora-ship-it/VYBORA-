import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity, ScrollView,
  Alert, StyleSheet, ActivityIndicator, Linking, KeyboardAvoidingView, Platform
} from 'react-native';
import {
  onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, sendPasswordResetEmail, signOut, updateProfile
} from 'firebase/auth';
import {
  addDoc, collection, doc, getDoc, limit, onSnapshot, orderBy,
  query, serverTimestamp, setDoc, updateDoc, where
} from 'firebase/firestore';
import { auth, db } from './firebase';

const UPI_ID = 'girdharisharma185@ybl';
const DEFAULT_PLANS = [
  { id: 'monthly', name: 'Monthly', price: 49, duration: '1 month', benefits: 'Ad-free • Premium filters', active: true },
  { id: 'quarterly', name: 'Quarterly', price: 129, duration: '3 months', benefits: 'Ad-free • More discovery', active: true },
  { id: 'yearly', name: 'Yearly', price: 399, duration: '12 months', benefits: 'All premium features', active: true }
];
const FEATURES = [
  { title: 'Profile', icon: '👤' },
  { title: 'Near Friends', icon: '📍' },
  { title: 'Friendship', icon: '🤝' },
  { title: 'Dating', icon: '❤️' },
  { title: 'Requests', icon: '✉️' },
  { title: 'Chat', icon: '💬' },
  { title: 'Voice Call', icon: '📞' },
  { title: 'Video Call', icon: '📹' },
  { title: 'Live', icon: '🔴' },
  { title: 'Translate', icon: '🌐' },
  { title: 'Premium', icon: '⭐' },
  { title: 'Admin', icon: '🛡️' },
  { title: 'Themes', icon: '🎨' }
];
const THEMES = {
  Purple: { bg: '#100522', panel: '#211039', accent: '#f5c85b', button: '#8b35d1', border: '#7044a8' },
  Blue: { bg: '#071629', panel: '#102943', accent: '#72d5ff', button: '#176db2', border: '#285d82' },
  Dark: { bg: '#101010', panel: '#202020', accent: '#f4c95d', button: '#555555', border: '#454545' },
  Rose: { bg: '#260e1b', panel: '#40182c', accent: '#ffb5d0', button: '#b63f76', border: '#82415e' }
};
const NAV = ['Home', ...FEATURES.map(x => x.title)];


function Button({ title, onPress, secondary = false, disabled = false, C }) {
  return <TouchableOpacity disabled={disabled} onPress={onPress} style={[s.button, { backgroundColor: secondary ? C.border : C.button }, disabled && { opacity: 0.5 }]}><Text style={s.buttonText}>{title}</Text></TouchableOpacity>;
}
function Field({ value, onChangeText, placeholder, secureTextEntry = false, keyboardType = 'default', multiline = false, C }) {
  return <TextInput value={String(value ?? '')} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#a89bbd" secureTextEntry={secureTextEntry} keyboardType={keyboardType} multiline={multiline} style={[s.input, { borderColor: C.border }, multiline && { minHeight: 85, textAlignVertical: 'top' }]} />;
}
function Card({ children, C }) { return <View style={[s.card, { backgroundColor: C.panel, borderColor: C.border }]}>{children}</View>; }
function Heading({ children }) { return <Text style={s.heading}>{children}</Text>; }

export default function App() {
  const [user, setUser] = useState(null), [profile, setProfile] = useState({});
  const [tab, setTab] = useState('Home'), [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState('login'), [email, setEmail] = useState('');
  const [password, setPassword] = useState(''), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [admin, setAdmin] = useState(false);
  const [profiles, setProfiles] = useState([]), [requests, setRequests] = useState([]);
  const [conversations, setConversations] = useState([]), [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]), [message, setMessage] = useState('');
  const [profileForm, setProfileForm] = useState({
    displayName: '', age: '', country: 'India', city: '', language: 'Hindi',
    gender: '', lookingFor: 'Friendship', bio: ''
  });
  const [search, setSearch] = useState(''), [searchCountry, setSearchCountry] = useState('India');
  const [searchLanguage, setSearchLanguage] = useState(''), [searchGender, setSearchGender] = useState('');
  const [minAge, setMinAge] = useState('18'), [maxAge, setMaxAge] = useState('60');
  const [translationText, setTranslationText] = useState('');
  const [translationTarget, setTranslationTarget] = useState('English');
  const [translated, setTranslated] = useState('');
  const [plans, setPlans] = useState(DEFAULT_PLANS), [planForm, setPlanForm] = useState({ name: '', price: '', duration: '', benefits: '' });
  const [offer, setOffer] = useState(''), [activeOffer, setActiveOffer] = useState('');
  const [themeName, setThemeName] = useState('Purple');
  const C = THEMES[themeName];

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async current => {
      setUser(current);
      if (current) {
        try {
          const snap = await getDoc(doc(db, 'users', current.uid));
          if (snap.exists()) {
            const p = snap.data(); setProfile(p);
            setProfileForm({
              displayName: p.displayName || '', age: String(p.age || ''),
              country: p.country || 'India', city: p.city || '',
              language: p.language || 'Hindi', gender: p.gender || '',
              lookingFor: p.lookingFor || 'Friendship', bio: p.bio || ''
            });
          } else {
            const fresh = { displayName: current.displayName || '', createdAt: serverTimestamp(), country: 'India', language: 'Hindi', discoverable: false };
            await setDoc(doc(db, 'users', current.uid), fresh); setProfile(fresh);
          }
          const token = await current.getIdTokenResult(true);
          setAdmin(token.claims.admin === true);
        } catch (e) { Alert.alert('Profile setup', e.message); }
      } else {
        setProfile({}); setAdmin(false); setProfiles([]); setRequests([]);
        setConversations([]); setSelectedChat(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'users'), where('discoverable', '==', true), limit(60));
    return onSnapshot(q, snap => setProfiles(snap.docs.filter(d => d.id !== user.uid).map(d => ({ id: d.id, ...d.data() }))), e => console.log(e.message));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'friendRequests'), where('toUid', '==', user.uid), limit(50));
    return onSnapshot(q, snap => setRequests(snap.docs.map(d => ({ id: d.id, ...d.data() }))), e => console.log(e.message));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'conversations'), where('members', 'array-contains', user.uid), limit(50));
    return onSnapshot(q, snap => setConversations(snap.docs.map(d => ({ id: d.id, ...d.data() }))), e => console.log(e.message));
  }, [user]);

  useEffect(() => {
    if (!selectedChat || !user) { setMessages([]); return; }
    const q = query(collection(db, 'conversations', selectedChat.id, 'messages'), orderBy('createdAt', 'asc'), limit(100));
    return onSnapshot(q, snap => setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() }))), e => Alert.alert('Chat error', e.message));
  }, [selectedChat, user]);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, 'siteSettings', 'offers'), snap => {
      setActiveOffer(snap.exists() && snap.data().active === true ? snap.data().text || '' : '');
    }, e => console.log(e.message));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'premiumPlans'), where('active', '==', true));
    return onSnapshot(q, snap => { if (!snap.empty) setPlans(snap.docs.map(d => ({ id: d.id, ...d.data() }))); }, e => console.log(e.message));
  }, [user]);

  const filteredProfiles = useMemo(() => profiles.filter(p => {
    const age = Number(p.age || 0);
    const text = `${p.displayName || ''} ${p.city || ''} ${p.country || ''} ${p.bio || ''}`.toLowerCase();
    return (!search || text.includes(search.toLowerCase())) &&
      (!searchCountry || (p.country || '').toLowerCase().includes(searchCountry.toLowerCase())) &&
      (!searchLanguage || (p.language || '').toLowerCase().includes(searchLanguage.toLowerCase())) &&
      (!searchGender || p.gender === searchGender) &&
      age >= Number(minAge || 18) && age <= Number(maxAge || 99);
  }), [profiles, search, searchCountry, searchLanguage, searchGender, minAge, maxAge]);

  const doAuth = async () => {
    if (!email.trim() || password.length < 6) return Alert.alert('Details required', 'Enter email and password (at least 6 characters).');
    setBusy(true);
    try {
      if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
        await setDoc(doc(db, 'users', cred.user.uid), {
          displayName: name.trim(), createdAt: serverTimestamp(), country: 'India',
          language: 'Hindi', discoverable: false, age: null, gender: '',
          lookingFor: 'Friendship', bio: ''
        });
      } else await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (e) { Alert.alert('Account error', e.message); }
    finally { setBusy(false); }
  };

  const saveProfile = async () => {
    if (!user) return;
    const age = Number(profileForm.age);
    if (!profileForm.displayName.trim()) return Alert.alert('Name required', 'Enter your display name.');
    if (!Number.isInteger(age) || age < 18 || age > 100) return Alert.alert('Age requirement', 'VYBORA discovery is for adults 18+.');
    setBusy(true);
    try {
      const data = { ...profileForm, age, discoverable: true, updatedAt: serverTimestamp() };
      await setDoc(doc(db, 'users', user.uid), data, { merge: true });
      setProfile(data); Alert.alert('Saved', 'Your profile has been saved.');
    } catch (e) { Alert.alert('Save failed', e.message); }
    finally { setBusy(false); }
  };

  const startConversation = async person => {
    if (!user) return;
    try {
      const pair = [user.uid, person.id].sort(), id = pair.join('_'), ref = doc(db, 'conversations', id);
      const snap = await getDoc(ref);
      if (!snap.exists()) await setDoc(ref, { members: pair, createdAt: serverTimestamp(), lastMessage: '', lastMessageAt: serverTimestamp() });
      setSelectedChat({ id, members: pair, otherName: person.displayName || 'VYBORA member' }); setTab('Chat');
    } catch (e) { Alert.alert('Could not open chat', e.message); }
  };

  const sendMessage = async () => {
    if (!message.trim() || !selectedChat || !user) return;
    const text = message.trim(); setMessage('');
    try {
      await addDoc(collection(db, 'conversations', selectedChat.id, 'messages'), { senderUid: user.uid, text, createdAt: serverTimestamp(), type: 'text' });
      await updateDoc(doc(db, 'conversations', selectedChat.id), { lastMessage: text, lastMessageAt: serverTimestamp() });
    } catch (e) { setMessage(text); Alert.alert('Message not sent', e.message); }
  };

  const sendRequest = async (person, type) => {
    if (!user) return;
    try {
      const existing = requests.find(r => r.fromUid === person.id && r.status === 'pending');
      if (existing) return Alert.alert('Request pending', 'There is already a pending request from this member.');
      await addDoc(collection(db, 'friendRequests'), { fromUid: user.uid, toUid: person.id, type, status: 'pending', createdAt: serverTimestamp() });
      Alert.alert('Request sent', `${type} request sent.`);
    } catch (e) { Alert.alert('Request failed', e.message); }
  };

  const respondRequest = async (req, accept) => {
    try {
      await updateDoc(doc(db, 'friendRequests', req.id), { status: accept ? 'accepted' : 'declined', respondedAt: serverTimestamp() });
      if (accept) {
        const pair = [user.uid, req.fromUid].sort(), id = pair.join('_');
        await setDoc(doc(db, 'conversations', id), { members: pair, createdAt: serverTimestamp(), lastMessage: '', lastMessageAt: serverTimestamp() }, { merge: true });
      }
      Alert.alert(accept ? 'Accepted' : 'Declined', accept ? 'Request accepted. You can chat.' : 'Request declined.');
    } catch (e) { Alert.alert('Request update failed', e.message); }
  };

  const reportUser = uid => Alert.alert('Report member', 'Send a safety report to VYBORA moderators?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Report', style: 'destructive', onPress: async () => {
      try { await addDoc(collection(db, 'reports'), { reportedUid: uid, reporterUid: user.uid, status: 'open', createdAt: serverTimestamp() }); Alert.alert('Report sent', 'Thank you.'); }
      catch (e) { Alert.alert('Report failed', e.message); }
    }}
  ]);

  const requestTranslation = () => {
    setTranslated('');
    if (!translationText.trim()) return Alert.alert('Text required', 'Enter text to translate.');
    Alert.alert('Translation setup required', 'Connect a translation provider API and secure backend before live translation can work.');
  };

  const buyPlan = async plan => {
    if (!user) return;
    const txn = `VYBORA-${user.uid.slice(0, 6)}-${Date.now()}`;
    try {
      await addDoc(collection(db, 'paymentRequests'), { uid: user.uid, planId: plan.id, amount: Number(plan.price), currency: 'INR', upiId: UPI_ID, reference: txn, status: 'pending_verification', createdAt: serverTimestamp() });
      const url = `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent('VYBORA')}&am=${Number(plan.price)}&cu=INR&tn=${encodeURIComponent(txn)}`;
      await Linking.openURL(url);
      Alert.alert('Payment initiated', 'Premium activates only after secure admin/server verification.');
    } catch (e) { Alert.alert('Payment request', e.message); }
  };

  const addPlan = async () => {
    if (!admin) return Alert.alert('Admin only', 'Admin permission is required.');
    if (!planForm.name.trim() || !planForm.price.trim() || !planForm.duration.trim()) return Alert.alert('Missing details', 'Enter plan name, price and duration.');
    const price = Number(planForm.price);
    if (!Number.isFinite(price) || price <= 0) return Alert.alert('Invalid price', 'Enter a valid plan price.');
    try {
      await setDoc(doc(db, 'premiumPlans', `plan_${Date.now()}`), { ...planForm, price, active: true, updatedAt: serverTimestamp() });
      setPlanForm({ name: '', price: '', duration: '', benefits: '' }); Alert.alert('Saved', 'Premium plan saved.');
    } catch (e) { Alert.alert('Plan save failed', e.message); }
  };

  const publishOffer = async () => {
    if (!admin) return Alert.alert('Admin only', 'Admin permission is required.');
    if (!offer.trim()) return Alert.alert('Offer required', 'Enter offer text.');
    try { await setDoc(doc(db, 'siteSettings', 'offers'), { text: offer.trim(), active: true, updatedAt: serverTimestamp() }); Alert.alert('Offer saved', 'Offer published on Home.'); }
    catch (e) { Alert.alert('Offer failed', e.message); }
  };

  const removeOffer = async () => {
    if (!admin) return;
    try { await setDoc(doc(db, 'siteSettings', 'offers'), { text: '', active: false, updatedAt: serverTimestamp() }); setOffer(''); Alert.alert('Offer removed', 'Home offer removed.'); }
    catch (e) { Alert.alert('Offer error', e.message); }
  };

  const go = t => { setTab(t); if (t !== 'Chat') setSelectedChat(null); };
  const renderPeople = kind => {
    const people = filteredProfiles.filter(p => kind === 'Near Friends' || (p.lookingFor || 'Friendship') === kind);
    if (!people.length) return <Text style={s.note}>No discoverable profiles match these filters yet.</Text>;
    return people.map(p => (
      <Card key={p.id}>
        <Text style={s.personName}>{p.displayName || 'VYBORA member'} · {p.age || '—'}</Text>
        <Text style={s.muted}>{[p.city, p.country, p.language, p.gender].filter(Boolean).join(' • ')}</Text>
        <Text style={s.body}>{p.bio || 'No bio added yet.'}</Text>
        <Button C={C} title="Message" onPress={() => startConversation(p)} />
        <Button C={C} secondary title={kind === 'Dating' ? 'Send dating interest' : 'Send friend request'} onPress={() => sendRequest(p, kind === 'Dating' ? 'dating' : 'friendship')} />
        <Button C={C} secondary title="Report member" onPress={() => reportUser(p.id)} />
      </Card>
    ));
  };

  if (loading) return <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}><ActivityIndicator color={C.accent} size="large" /></SafeAreaView>;

  if (!user) return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.container}>
          <Text style={[s.brand, { color: C.accent }]}>VYBORA</Text>
          <Text style={s.tagline}>CONNECT PRIVATELY. MEET GLOBALLY.</Text>
          <Card C={C}>
            <Heading>{authMode === 'login' ? 'Welcome back' : 'Create your account'}</Heading>
            {authMode === 'signup' && <Field C={C} value={name} onChangeText={setName} placeholder="Your name" />}
            <Field C={C} value={email} onChangeText={setEmail} placeholder="Email address" keyboardType="email-address" />
            <Field C={C} value={password} onChangeText={setPassword} placeholder="Password (minimum 6 characters)" secureTextEntry />
            <Button C={C} title={busy ? 'Please wait…' : authMode === 'login' ? 'Login' : 'Create account'} onPress={doAuth} disabled={busy} />
            <Button C={C} secondary title={authMode === 'login' ? 'Create new account' : 'I already have an account'} onPress={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')} />
            <Button C={C} secondary title="Forgot password" onPress={async () => {
              if (!email.trim()) return Alert.alert('Email required', 'Enter your email first.');
              try { await sendPasswordResetEmail(auth, email.trim()); Alert.alert('Email sent', 'Check your inbox.'); }
              catch (e) { Alert.alert('Reset failed', e.message); }
            }} />
          </Card>
          <Text style={s.footer}>VYBORA is for adults 18+. Never share passwords or payment PINs.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bg }]}>
      <View style={s.top}>
        <View><Text style={[s.brandSmall, { color: C.accent }]}>VYBORA</Text><Text style={s.muted}>Hi, {profile.displayName || user.email}</Text></View>
        <TouchableOpacity onPress={() => signOut(auth)}><Text style={[s.logout, { color: C.accent }]}>Logout</Text></TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={s.container}>
        {tab !== 'Home' && <Button C={C} secondary title="← Home" onPress={() => go('Home')} />}
        {tab === 'Home' && <>
          <Heading>Connect privately. Meet globally.</Heading>
          {activeOffer ? <Card C={C}><Text style={[s.offerTitle, { color: C.accent }]}>SPECIAL OFFER</Text><Text style={s.offerText}>{activeOffer}</Text></Card> : null}
          <Card C={C}><Text style={[s.cardTitle, { color: C.accent }]}>Welcome to VYBORA</Text><Text style={s.body}>Private conversations, friendship, dating and language connection.</Text><Text style={s.note}>Complete your profile to appear in discovery. Discovery is for adults 18+.</Text></Card>
          <Text style={[s.sectionTitle, { color: C.accent }]}>Explore VYBORA</Text>
          <View style={s.grid}>{FEATURES.map(item => <TouchableOpacity key={item.title} onPress={() => go(item.title)} style={[s.tile, { backgroundColor: C.panel, borderColor: C.border }]}><Text style={s.tileIcon}>{item.icon}</Text><Text style={s.tileText}>{item.title}</Text></TouchableOpacity>)}</View>
          <Card C={C}><Text style={[s.cardTitle, { color: C.accent }]}>Your account</Text><Text style={s.body}>Pending requests: {requests.filter(r => r.status === 'pending').length}</Text><Text style={s.body}>Conversations: {conversations.length}</Text></Card>
        </>}

        {tab === 'Profile' && <>
          <Heading>Your Profile</Heading><Card C={C}>
            {Object.keys(profileForm).map(k => <Field C={C} key={k} value={profileForm[k]} onChangeText={v => setProfileForm(f => ({ ...f, [k]: v }))} placeholder={{ displayName: 'Display name', age: 'Age (18+)', country: 'Country', city: 'City', language: 'Preferred language', gender: 'Gender (optional)', lookingFor: 'Friendship or Dating', bio: 'Short bio' }[k]} keyboardType={k === 'age' ? 'numeric' : 'default'} multiline={k === 'bio'} />)}
            <Text style={s.note}>Saving makes your profile discoverable. Do not post phone numbers or addresses publicly.</Text>
            <Button C={C} title={busy ? 'Saving…' : 'Save profile'} onPress={saveProfile} disabled={busy} />
          </Card>
        </>}

        {['Near Friends', 'Friendship', 'Dating'].includes(tab) && <>
          <Heading>{tab}</Heading><Card C={C}>
            <Field C={C} value={search} onChangeText={setSearch} placeholder="Search name, city or bio" />
            <Field C={C} value={searchCountry} onChangeText={setSearchCountry} placeholder="Country" />
            <Field C={C} value={searchLanguage} onChangeText={setSearchLanguage} placeholder="Language (optional)" />
            <Field C={C} value={searchGender} onChangeText={setSearchGender} placeholder="Gender filter (optional)" />
            <View style={s.row}><View style={{ flex: 1 }}><Field C={C} value={minAge} onChangeText={setMinAge} placeholder="Min age" keyboardType="numeric" /></View><View style={{ flex: 1 }}><Field C={C} value={maxAge} onChangeText={setMaxAge} placeholder="Max age" keyboardType="numeric" /></View></View>
            <Text style={s.note}>Nearby currently uses profile country/city filters, not live GPS location.</Text>
          </Card>{renderPeople(tab)}
        </>}

        {tab === 'Requests' && <>
          <Heading>Friend Requests</Heading>
          {requests.filter(r => r.status === 'pending').length === 0 && <Card C={C}><Text style={s.body}>No pending requests right now.</Text></Card>}
          {requests.filter(r => r.status === 'pending').map(req => {
            const sender = profiles.find(p => p.id === req.fromUid);
            return <Card key={req.id}><Text style={s.personName}>{sender?.displayName || 'VYBORA member'}</Text><Text style={s.muted}>{req.type === 'dating' ? 'Dating interest' : 'Friendship request'}</Text><Button C={C} title="Accept request" onPress={() => respondRequest(req, true)} /><Button C={C} secondary title="Decline request" onPress={() => respondRequest(req, false)} /></Card>;
          })}
        </>}

        {tab === 'Chat' && <>
          <Heading>{selectedChat ? selectedChat.otherName || 'Private Chat' : 'Your Chats'}</Heading>
          {selectedChat ? <Card C={C}>
            <Button C={C} secondary title="Back to conversations" onPress={() => setSelectedChat(null)} />
            {messages.map(m => <View key={m.id} style={[s.bubble, m.senderUid === user.uid ? s.myBubble : s.theirBubble]}><Text style={s.body}>{m.text}</Text></View>)}
            <Field C={C} value={message} onChangeText={setMessage} placeholder="Write a message…" multiline />
            <Button C={C} title="Send message" onPress={sendMessage} />
          </Card> : <>
            {conversations.map(c => {
              const otherUid = (c.members || []).find(uid => uid !== user.uid);
              const other = profiles.find(p => p.id === otherUid);
              return <Card key={c.id}><Text style={s.personName}>{other?.displayName || 'Private conversation'}</Text><Text style={s.muted}>{c.lastMessage || 'No messages yet'}</Text><Button C={C} title="Open chat" onPress={() => setSelectedChat({ ...c, otherName: other?.displayName || 'VYBORA member' })} /></Card>;
            })}
            {!conversations.length && <Text style={s.note}>Your conversations will appear here.</Text>}
          </>}
        </>}

        {tab === 'Translate' && <><Heading>Message Translation</Heading><Card C={C}>
          <Text style={s.note}>Translation needs a translation provider and secure backend connection.</Text>
          <Field C={C} value={translationTarget} onChangeText={setTranslationTarget} placeholder="Target language" />
          <Field C={C} value={translationText} onChangeText={setTranslationText} placeholder="Text to translate" multiline />
          <Button C={C} title="Translate" onPress={requestTranslation} />
          {translated ? <Text style={s.body}>{translated}</Text> : null}
        </Card></>}

        {['Voice Call', 'Video Call', 'Live'].includes(tab) && <><Heading>{tab}</Heading><Card C={C}>
          <Text style={[s.cardTitle, { color: C.accent }]}>{tab === 'Live' ? 'VYBORA Live' : `VYBORA ${tab}`}</Text>
          <Text style={s.body}>{tab === 'Live' ? 'Live streaming entry screen.' : `Start a ${tab.toLowerCase()} with a connected friend.`}</Text>
          <Text style={s.note}>This screen is a placeholder. Real-time calling/live streaming requires a calling or streaming provider, backend room/token creation, permissions, and additional integration. It is not active yet.</Text>
          <Button C={C} title="Go to Chat" onPress={() => go('Chat')} />
        </Card></>}

        {tab === 'Premium' && <><Heading>VYBORA Premium</Heading><Card C={C}>
          <Text style={s.body}>Premium benefits depend on the active plan. Payment remains pending until verified by a trusted admin/server.</Text>
          {plans.map(p => <View key={p.id} style={s.plan}><View style={{ flex: 1 }}><Text style={s.personName}>{p.name} · ₹{p.price}</Text><Text style={s.muted}>{p.duration} · {p.benefits}</Text></View><Button C={C} title="Pay by UPI" onPress={() => buyPlan(p)} /></View>)}
          <Text style={s.note}>Never share your UPI PIN or OTP.</Text>
        </Card></>}

        {tab === 'Admin' && <><Heading>Admin Panel</Heading>{admin ? <Card C={C}>
          <Text style={[s.cardTitle, { color: C.accent }]}>Administrator controls</Text>
          <Text style={s.note}>Admin access requires Firebase custom claim admin=true assigned securely by the project owner.</Text>
          <Text style={s.formTitle}>Add Premium Plan</Text>
          <Field C={C} value={planForm.name} onChangeText={v => setPlanForm(f => ({ ...f, name: v }))} placeholder="Plan name" />
          <Field C={C} value={planForm.price} onChangeText={v => setPlanForm(f => ({ ...f, price: v }))} placeholder="Price INR" keyboardType="numeric" />
          <Field C={C} value={planForm.duration} onChangeText={v => setPlanForm(f => ({ ...f, duration: v }))} placeholder="Duration" />
          <Field C={C} value={planForm.benefits} onChangeText={v => setPlanForm(f => ({ ...f, benefits: v }))} placeholder="Benefits" />
          <Button C={C} title="Save plan" onPress={addPlan} />
          <Text style={s.formTitle}>Publish offer</Text>
          <Field C={C} value={offer} onChangeText={setOffer} placeholder="Offer text" multiline />
          <Button C={C} title="Publish offer" onPress={publishOffer} />
          <Button C={C} secondary title="Remove active offer" onPress={removeOffer} />
          <Text style={s.formTitle}>Moderation</Text>
          <Button C={C} secondary title="Reports are stored in Firestore" onPress={() => Alert.alert('Moderation', 'Review reports in Firebase Console until a protected moderation queue is added.')} />
        </Card> : <Card C={C}><Text style={s.body}>Admin access is not enabled for this account. A secure custom claim must be assigned using Firebase Admin SDK on a trusted server.</Text></Card>}</>}

        {tab === 'Themes' && <><Heading>Choose Theme</Heading><Card C={C}>
          <Text style={s.body}>Select the app colour theme.</Text>
          {Object.keys(THEMES).map(t => <Button C={C} key={t} title={`${t}${themeName === t ? ' ✓' : ''}`} onPress={() => setThemeName(t)} secondary={themeName !== t} />)}
          <Text style={s.note}>Theme selection currently applies while this app session is open. Persistent saving can be added later.</Text>
        </Card></>}

        <Text style={s.footer}>VYBORA • Chat · Connect · Date · 18+</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 18, paddingBottom: 42 },
  brand: { fontSize: 40, fontWeight: '900', letterSpacing: 5, textAlign: 'center', marginTop: 28 },
  brandSmall: { fontSize: 24, fontWeight: '900', letterSpacing: 3 },
  tagline: { color: '#d7b7ff', textAlign: 'center', fontSize: 11, letterSpacing: 1.5, marginBottom: 24 },
  top: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logout: { fontWeight: '800' },
  heading: { color: '#fff', fontSize: 23, fontWeight: '800', marginBottom: 14 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 19, fontWeight: '800', marginBottom: 10 },
  body: { color: '#f5efff', fontSize: 14, lineHeight: 22 },
  note: { color: '#c4b3d7', fontSize: 12, lineHeight: 18, marginTop: 8 },
  input: { backgroundColor: '#160a27', borderWidth: 1, borderRadius: 10, color: '#fff', padding: 12, marginBottom: 10, minHeight: 45 },
  button: { padding: 13, borderRadius: 12, marginTop: 8, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  muted: { color: '#c4b3d7', fontSize: 12, marginTop: 4 },
  personName: { color: '#fff', fontWeight: '800', fontSize: 16 },
  row: { flexDirection: 'row', gap: 8 },
  plan: { borderTopWidth: 1, borderTopColor: '#49305f', paddingVertical: 12 },
  formTitle: { color: '#f5c85b', fontSize: 16, fontWeight: '800', marginTop: 14, marginBottom: 8 },
  bubble: { padding: 10, borderRadius: 12, marginVertical: 5, maxWidth: '88%' },
  myBubble: { backgroundColor: '#563080', alignSelf: 'flex-end' },
  theirBubble: { backgroundColor: '#352147', alignSelf: 'flex-start' },
  offerTitle: { fontSize: 17, fontWeight: '900', marginBottom: 8 },
  offerText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  footer: { color: '#8e79a7', textAlign: 'center', marginTop: 16, fontSize: 11 },
  sectionTitle: { fontSize: 19, fontWeight: '900', marginBottom: 12, marginTop: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 14 },
  tile: { width: '31.5%', minHeight: 104, borderWidth: 1, borderRadius: 16, marginBottom: 10, alignItems: 'center', justifyContent: 'center', padding: 8 },
  tileIcon: { fontSize: 29, marginBottom: 8 },
  tileText: { color: '#fff', fontWeight: '700', fontSize: 12, textAlign: 'center' }
});
