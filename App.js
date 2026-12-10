import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity, ScrollView,
  Alert, StyleSheet, ActivityIndicator, Linking, KeyboardAvoidingView, Platform
} from 'react-native';

import {
  onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, sendPasswordResetEmail,
  signOut, updateProfile
} from 'firebase/auth';

import {
  addDoc, collection, doc, getDoc, limit, onSnapshot,
  orderBy, query, serverTimestamp, setDoc, updateDoc, where
} from 'firebase/firestore';

import { auth, db } from './firebase';

const COLORS = {
  bg: '#100522',
  panel: '#211039',
  purple: '#7432bd',
  gold: '#f5c85b',
  text: '#fff',
  muted: '#c4b3d7',
  border: '#49305f'
};

const UPI_ID = 'girdharisharma185@ybl';

const DEFAULT_PLANS = [
  { id: 'monthly', name: 'Monthly', price: 49, duration: '1 month', benefits: 'Ad-free • Premium filters' },
  { id: 'quarterly', name: 'Quarterly', price: 129, duration: '3 months', benefits: 'Ad-free • Premium filters • More discovery' },
  { id: 'yearly', name: 'Yearly', price: 399, duration: '12 months', benefits: 'All premium features' }
];

const TABS = [
  'Home', 'Profile', 'Near Friends', 'Friendship',
  'Dating', 'Requests', 'Chat', 'Translate', 'Premium', 'Admin'
];

function Button({ title, onPress, secondary = false, disabled = false }) {
  return (
    <TouchableOpacity
      disabled={disabled}
      onPress={onPress}
      style={[
        s.button,
        secondary && s.secondary,
        disabled && { opacity: 0.5 }
      ]}
    >
      <Text style={s.buttonText}>{title}</Text>
    </TouchableOpacity>
  );
}

function Field({
  value, onChangeText, placeholder,
  secureTextEntry = false,
  keyboardType = 'default',
  multiline = false
}) {
  return (
    <TextInput
      value={String(value ?? '')}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#a89bbd"
      secureTextEntry={secureTextEntry}
      keyboardType={keyboardType}
      multiline={multiline}
      style={[
        s.input,
        multiline && { minHeight: 85, textAlignVertical: 'top' }
      ]}
    />
  );
}

function Card({ children }) {
  return <View style={s.card}>{children}</View>;
}

function Heading({ children }) {
  return <Text style={s.heading}>{children}</Text>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState({});
  const [tab, setTab] = useState('Home');
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const [profiles, setProfiles] = useState([]);
  const [requests, setRequests] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');

  const [profileForm, setProfileForm] = useState({
    displayName: '',
    age: '',
    country: 'India',
    city: '',
    language: 'Hindi',
    gender: '',
    lookingFor: 'Friendship',
    bio: ''
  });

  const [translationText, setTranslationText] = useState('');
  const [translationTarget, setTranslationTarget] = useState('English');
  const [translated, setTranslated] = useState('');

  const [plans, setPlans] = useState(DEFAULT_PLANS);
  const [planForm, setPlanForm] = useState({
    name: '', price: '', duration: '', benefits: ''
  });

  const [offer, setOffer] = useState('');
  const [activeOffer, setActiveOffer] = useState('');
  const [admin, setAdmin] = useState(false);

  const [searchCountry, setSearchCountry] = useState('India');
  const [searchLanguage, setSearchLanguage] = useState('');
  const [searchGender, setSearchGender] = useState('');
  const [minAge, setMinAge] = useState('18');
  const [maxAge, setMaxAge] = useState('60');

  // AUTHENTICATION AND PROFILE
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async current => {
      setUser(current);

      if (current) {
        try {
          const snap = await getDoc(doc(db, 'users', current.uid));

          if (snap.exists()) {
            const p = snap.data();
            setProfile(p);

            setProfileForm({
              displayName: p.displayName || '',
              age: String(p.age || ''),
              country: p.country || 'India',
              city: p.city || '',
              language: p.language || 'Hindi',
              gender: p.gender || '',
              lookingFor: p.lookingFor || 'Friendship',
              bio: p.bio || ''
            });
          } else {
            const fresh = {
              displayName: current.displayName || '',
              createdAt: serverTimestamp(),
              country: 'India',
              language: 'Hindi',
              discoverable: false
            };

            await setDoc(doc(db, 'users', current.uid), fresh);
            setProfile(fresh);
          }

          const token = await current.getIdTokenResult(true);
          setAdmin(token.claims.admin === true);

        } catch (e) {
          Alert.alert('Profile setup', e.message);
        }
      } else {
        setProfile({});
        setAdmin(false);
        setProfiles([]);
        setRequests([]);
        setConversations([]);
        setSelectedChat(null);
      }

      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // DISCOVERABLE PROFILES
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'users'),
      where('discoverable', '==', true),
      limit(60)
    );

    return onSnapshot(
      q,
      snap => {
        setProfiles(
          snap.docs
            .filter(d => d.id !== user.uid)
            .map(d => ({ id: d.id, ...d.data() }))
        );
      },
      e => console.log('Profiles error:', e.message)
    );
  }, [user]);

  // INCOMING FRIEND REQUESTS
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'friendRequests'),
      where('toUid', '==', user.uid),
      limit(50)
    );

    return onSnapshot(
      q,
      snap => setRequests(
        snap.docs.map(d => ({ id: d.id, ...d.data() }))
      ),
      e => console.log('Requests error:', e.message)
    );
  }, [user]);

  // CONVERSATIONS
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'conversations'),
      where('members', 'array-contains', user.uid),
      limit(50)
    );

    return onSnapshot(
      q,
      snap => setConversations(
        snap.docs.map(d => ({ id: d.id, ...d.data() }))
      ),
      e => console.log('Conversations error:', e.message)
    );
  }, [user]);

  // CHAT MESSAGES
  useEffect(() => {
    if (!selectedChat || !user) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, 'conversations', selectedChat.id, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    return onSnapshot(
      q,
      snap => setMessages(
        snap.docs.map(d => ({ id: d.id, ...d.data() }))
      ),
      e => Alert.alert('Chat error', e.message)
    );
  }, [selectedChat, user]);

  // ACTIVE OFFER ON HOME
  useEffect(() => {
    if (!user) return;

    return onSnapshot(
      doc(db, 'siteSettings', 'offers'),
      snap => {
        if (snap.exists() && snap.data().active === true) {
          setActiveOffer(snap.data().text || '');
        } else {
          setActiveOffer('');
        }
      },
      e => console.log('Offer error:', e.message)
    );
  }, [user]);

  // PREMIUM PLANS
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'premiumPlans'),
      where('active', '==', true)
    );

    return onSnapshot(
      q,
      snap => {
        if (!snap.empty) {
          setPlans(
            snap.docs.map(d => ({ id: d.id, ...d.data() }))
          );
        }
      },
      e => console.log('Plans error:', e.message)
    );
  }, [user]);

  const filteredProfiles = useMemo(() => {
    return profiles.filter(p => {
      const age = Number(p.age || 0);

      return (
        (!searchCountry ||
          (p.country || '').toLowerCase().includes(searchCountry.toLowerCase())) &&
        (!searchLanguage ||
          (p.language || '').toLowerCase().includes(searchLanguage.toLowerCase())) &&
        (!searchGender || p.gender === searchGender) &&
        age >= Number(minAge || 18) &&
        age <= Number(maxAge || 99)
      );
    });
  }, [
    profiles, searchCountry, searchLanguage,
    searchGender, minAge, maxAge
  ]);

  // LOGIN AND SIGNUP
  const doAuth = async () => {
    if (!email.trim() || password.length < 6) {
      return Alert.alert(
        'Details required',
        'Enter email and password (at least 6 characters).'
      );
    }

    setBusy(true);

    try {
      if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(
          auth, email.trim(), password
        );

        if (name.trim()) {
          await updateProfile(cred.user, {
            displayName: name.trim()
          });
        }

        await setDoc(doc(db, 'users', cred.user.uid), {
          displayName: name.trim(),
          createdAt: serverTimestamp(),
          country: 'India',
          language: 'Hindi',
          discoverable: false,
          age: null,
          gender: '',
          lookingFor: 'Friendship',
          bio: ''
        });
      } else {
        await signInWithEmailAndPassword(
          auth, email.trim(), password
        );
      }
    } catch (e) {
      Alert.alert('Account error', e.message);
    } finally {
      setBusy(false);
    }
  };

  // SAVE PROFILE
  const saveProfile = async () => {
    if (!user) return;

    const age = Number(profileForm.age);

    if (!profileForm.displayName.trim()) {
      return Alert.alert('Name required', 'Enter your display name.');
    }

    if (!Number.isInteger(age) || age < 18 || age > 100) {
      return Alert.alert(
        'Age requirement',
        'VYBORA discovery is for adults 18+.'
      );
    }

    setBusy(true);

    try {
      const data = {
        ...profileForm,
        age,
        discoverable: true,
        updatedAt: serverTimestamp()
      };

      await setDoc(doc(db, 'users', user.uid), data, {
        merge: true
      });

      setProfile(data);
      Alert.alert('Saved', 'Your profile has been saved.');
    } catch (e) {
      Alert.alert('Save failed', e.message);
    } finally {
      setBusy(false);
    }
  };

  // OPEN CONVERSATION
  const startConversation = async person => {
    if (!user) return;

    try {
      const pair = [user.uid, person.id].sort();
      const conversationId = pair.join('_');
      const ref = doc(db, 'conversations', conversationId);
      const snap = await getDoc(ref);

      if (!snap.exists()) {
        await setDoc(ref, {
          members: pair,
          createdAt: serverTimestamp(),
          lastMessage: '',
          lastMessageAt: serverTimestamp()
        });
      }

      setSelectedChat({
        id: conversationId,
        members: pair,
        otherName: person.displayName || 'VYBORA member'
      });

      setTab('Chat');
    } catch (e) {
      Alert.alert('Could not open chat', e.message);
    }
  };

  // SEND MESSAGE
  const sendMessage = async () => {
    if (!message.trim() || !selectedChat || !user) return;

    const text = message.trim();
    setMessage('');

    try {
      await addDoc(
        collection(db, 'conversations', selectedChat.id, 'messages'),
        {
          senderUid: user.uid,
          text,
          createdAt: serverTimestamp(),
          type: 'text'
        }
      );

      await updateDoc(
        doc(db, 'conversations', selectedChat.id),
        {
          lastMessage: text,
          lastMessageAt: serverTimestamp()
        }
      );
    } catch (e) {
      setMessage(text);
      Alert.alert('Message not sent', e.message);
    }
  };

  // SEND FRIENDSHIP OR DATING REQUEST
  const sendRequest = async (person, type) => {
    if (!user) return;

    try {
      const existing = requests.find(
        r => r.fromUid === person.id && r.status === 'pending'
      );

      if (existing) {
        return Alert.alert(
          'Request pending',
          'There is already a pending request from this member.'
        );
      }

      await addDoc(collection(db, 'friendRequests'), {
        fromUid: user.uid,
        toUid: person.id,
        type,
        status: 'pending',
        createdAt: serverTimestamp()
      });

      Alert.alert(
        'Request sent',
        `${type} request sent to ${person.displayName || 'member'}.`
      );
    } catch (e) {
      Alert.alert('Request failed', e.message);
    }
  };

  // ACCEPT OR DECLINE REQUEST
  const respondRequest = async (req, accept) => {
    try {
      await updateDoc(
        doc(db, 'friendRequests', req.id),
        {
          status: accept ? 'accepted' : 'declined',
          respondedAt: serverTimestamp()
        }
      );

      if (accept) {
        const pair = [user.uid, req.fromUid].sort();
        const id = pair.join('_');

        await setDoc(
          doc(db, 'conversations', id),
          {
            members: pair,
            createdAt: serverTimestamp(),
            lastMessage: '',
            lastMessageAt: serverTimestamp()
          },
          { merge: true }
        );

        Alert.alert('Accepted', 'Request accepted. You can start chatting.');
      } else {
        Alert.alert('Declined', 'Request declined.');
      }
    } catch (e) {
      Alert.alert('Request update failed', e.message);
    }
  };

  // REPORT MEMBER
  const reportUser = uid => {
    Alert.alert(
      'Report member',
      'Send a safety report to VYBORA moderators?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Report',
          style: 'destructive',
          onPress: async () => {
            try {
              await addDoc(collection(db, 'reports'), {
                reportedUid: uid,
                reporterUid: user.uid,
                status: 'open',
                createdAt: serverTimestamp()
              });

              Alert.alert(
                'Report sent',
                'Thank you. Our moderation team can review it.'
              );
            } catch (e) {
              Alert.alert('Report failed', e.message);
            }
          }
        }
      ]
    );
  };

  // TRANSLATION PLACEHOLDER
  const requestTranslation = async () => {
    setTranslated('');

    if (!translationText.trim()) {
      return Alert.alert('Text required', 'Enter text to translate.');
    }

    Alert.alert(
      'Translation setup required',
      'Live translation needs a translation provider API and secure backend. This button does not pretend to translate text.'
    );
  };

  // UPI PAYMENT REQUEST
  const buyPlan = async plan => {
    if (!user) return;

    const txn = `VYBORA-${user.uid.slice(0, 6)}-${Date.now()}`;

    try {
      await addDoc(collection(db, 'paymentRequests'), {
        uid: user.uid,
        planId: plan.id,
        amount: Number(plan.price),
        currency: 'INR',
        upiId: UPI_ID,
        reference: txn,
        status: 'pending_verification',
        createdAt: serverTimestamp()
      });

      const url =
        `upi://pay?pa=${encodeURIComponent(UPI_ID)}` +
        `&pn=${encodeURIComponent('VYBORA')}` +
        `&am=${Number(plan.price)}` +
        `&cu=INR&tn=${encodeURIComponent(txn)}`;

      await Linking.openURL(url);

      Alert.alert(
        'Payment initiated',
        'After paying, keep your UPI transaction ID. Premium activates only after secure admin/server verification.'
      );
    } catch (e) {
      Alert.alert('Payment request', e.message);
    }
  };

  // ADMIN: ADD PREMIUM PLAN
  const addPlan = async () => {
    if (!admin) {
      return Alert.alert('Admin only', 'Admin permission is required.');
    }

    if (
      !planForm.name.trim() ||
      !planForm.price.trim() ||
      !planForm.duration.trim()
    ) {
      return Alert.alert(
        'Missing details',
        'Enter plan name, price and duration.'
      );
    }

    const price = Number(planForm.price);

    if (!Number.isFinite(price) || price <= 0) {
      return Alert.alert('Invalid price', 'Enter a valid plan price.');
    }

    try {
      await setDoc(
        doc(db, 'premiumPlans', `plan_${Date.now()}`),
        {
          ...planForm,
          price,
          active: true,
          updatedAt: serverTimestamp()
        }
      );

      setPlanForm({
        name: '', price: '', duration: '', benefits: ''
      });

      Alert.alert('Saved', 'Premium plan saved.');
    } catch (e) {
      Alert.alert('Plan save failed', e.message);
    }
  };

  // ADMIN: PUBLISH OFFER
  const acceptOffer = async () => {
    if (!admin) {
      return Alert.alert('Admin only', 'Admin permission is required.');
    }

    if (!offer.trim()) {
      return Alert.alert('Offer required', 'Enter offer text.');
    }

    try {
      await setDoc(
        doc(db, 'siteSettings', 'offers'),
        {
          text: offer.trim(),
          active: true,
          updatedAt: serverTimestamp()
        }
      );

      Alert.alert('Offer saved', 'Offer published on Home.');
    } catch (e) {
      Alert.alert('Offer failed', e.message);
    }
  };

  // ADMIN: REMOVE OFFER
  const removeOffer = async () => {
    if (!admin) return;

    try {
      await setDoc(
        doc(db, 'siteSettings', 'offers'),
        {
          text: '',
          active: false,
          updatedAt: serverTimestamp()
        }
      );

      setOffer('');
      Alert.alert('Offer removed', 'Home offer has been removed.');
    } catch (e) {
      Alert.alert('Offer error', e.message);
    }
  };

  // LOADING SCREEN
  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <ActivityIndicator color={COLORS.gold} size="large" />
      </SafeAreaView>
    );
  }

  // LOGIN SCREEN
  if (!user) {
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={s.container}>
            <Text style={s.brand}>VYBORA</Text>
            <Text style={s.tagline}>
              CONNECT PRIVATELY. MEET GLOBALLY.
            </Text>

            <Card>
              <Heading>
                {authMode === 'login'
                  ? 'Welcome back'
                  : 'Create your account'}
              </Heading>

              {authMode === 'signup' && (
                <Field
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name"
                />
              )}

              <Field
                value={email}
                onChangeText={setEmail}
                placeholder="Email address"
                keyboardType="email-address"
              />

              <Field
                value={password}
                onChangeText={setPassword}
                placeholder="Password (minimum 6 characters)"
                secureTextEntry
              />

              <Button
                title={
                  busy
                    ? 'Please wait…'
                    : authMode === 'login'
                    ? 'Login'
                    : 'Create account'
                }
                onPress={doAuth}
                disabled={busy}
              />

              <Button
                secondary
                title={
                  authMode === 'login'
                    ? 'Create new account'
                    : 'I already have an account'
                }
                onPress={() =>
                  setAuthMode(
                    authMode === 'login' ? 'signup' : 'login'
                  )
                }
              />

              <Button
                secondary
                title="Forgot password"
                onPress={async () => {
                  if (!email.trim()) {
                    return Alert.alert(
                      'Email required',
                      'Enter your email first.'
                    );
                  }

                  try {
                    await sendPasswordResetEmail(auth, email.trim());
                    Alert.alert(
                      'Email sent',
                      'Check your inbox for password reset.'
                    );
                  } catch (e) {
                    Alert.alert('Reset failed', e.message);
                  }
                }}
              />
            </Card>

            <Text style={s.footer}>
              VYBORA is for adults 18+. Be respectful. Never share
              passwords or payment PINs.
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // PEOPLE LIST
  const renderPeople = kind => {
    const people = filteredProfiles.filter(p =>
      kind === 'Near Friends'
        ? true
        : (p.lookingFor || 'Friendship') === kind
    );

    return people.map(p => (
      <Card key={p.id}>
        <Text style={s.personName}>
          {p.displayName || 'VYBORA member'} · {p.age || '—'}
        </Text>

        <Text style={s.muted}>
          {[p.city, p.country, p.language, p.gender]
            .filter(Boolean)
            .join(' • ')}
        </Text>

        <Text style={s.body}>
          {p.bio || 'No bio added yet.'}
        </Text>

        <Button
          title="Message"
          onPress={() => startConversation(p)}
        />

        <Button
          secondary
          title={
            kind === 'Dating'
              ? 'Send dating interest'
              : 'Send friend request'
          }
          onPress={() =>
            sendRequest(
              p,
              kind === 'Dating' ? 'dating' : 'friendship'
            )
          }
        />

        <Button
          secondary
          title="Report member"
          onPress={() => reportUser(p.id)}
        />
      </Card>
    ));
  };

  // MAIN APP
  return (
    <SafeAreaView style={s.safe}>
      <View style={s.top}>
        <View>
          <Text style={s.brandSmall}>VYBORA</Text>
          <Text style={s.muted}>
            Hi, {profile.displayName || user.email}
          </Text>
        </View>

        <TouchableOpacity onPress={() => signOut(auth)}>
          <Text style={s.logout}>Logout</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        style={s.nav}
        showsHorizontalScrollIndicator={false}
      >
        {TABS.map(t => (
          <TouchableOpacity
            key={t}
            onPress={() => {
              setTab(t);
              if (t !== 'Chat') setSelectedChat(null);
            }}
            style={[
              s.navItem,
              tab === t && s.navActive
            ]}
          >
            <Text style={s.navText}>{t}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={s.container}>

        {/* HOME */}
        {tab === 'Home' && (
          <>
            <Heading>Connect privately. Meet globally.</Heading>

            {activeOffer ? (
              <Card>
                <Text style={s.offerTitle}>SPECIAL OFFER</Text>
                <Text style={s.offerText}>{activeOffer}</Text>
              </Card>
            ) : null}

            <Card>
              <Text style={s.cardTitle}>Welcome to VYBORA</Text>
              <Text style={s.body}>
                Private conversations, friendship, dating and
                language connection.
              </Text>
              <Text style={s.note}>
                Complete your profile to appear in discovery.
                Only adults 18+ can use discovery.
              </Text>
            </Card>

            <Card>
              <Text style={s.cardTitle}>Your account</Text>
              <Text style={s.body}>
                Pending requests: {
                  requests.filter(r => r.status === 'pending').length
                }
              </Text>
              <Text style={s.body}>
                Conversations: {conversations.length}
              </Text>
              <Button
                title="View friend requests"
                onPress={() => setTab('Requests')}
              />
            </Card>
          </>
        )}

        {/* PROFILE */}
        {tab === 'Profile' && (
          <>
            <Heading>Your Profile</Heading>

            <Card>
              {Object.keys(profileForm).map(k => (
                <Field
                  key={k}
                  value={profileForm[k]}
                  onChangeText={v =>
                    setProfileForm(f => ({ ...f, [k]: v }))
                  }
                  placeholder={{
                    displayName: 'Display name',
                    age: 'Age (18+)',
                    country: 'Country',
                    city: 'City',
                    language: 'Preferred language',
                    gender: 'Gender (optional)',
                    lookingFor: 'Friendship or Dating',
                    bio: 'Short bio'
                  }[k]}
                  keyboardType={k === 'age' ? 'numeric' : 'default'}
                  multiline={k === 'bio'}
                />
              ))}

              <Text style={s.note}>
                Saving makes your profile discoverable. Avoid
                posting phone numbers, addresses or sensitive
                information publicly.
              </Text>

              <Button
                title={busy ? 'Saving…' : 'Save profile'}
                onPress={saveProfile}
                disabled={busy}
              />
            </Card>
          </>
        )}

        {/* DISCOVERY */}
        {['Near Friends', 'Friendship', 'Dating'].includes(tab) && (
          <>
            <Heading>{tab}</Heading>

            <Card>
              <Field
                value={searchCountry}
                onChangeText={setSearchCountry}
                placeholder="Country"
              />

              <Field
                value={searchLanguage}
                onChangeText={setSearchLanguage}
                placeholder="Language (optional)"
              />

              <Field
                value={searchGender}
                onChangeText={setSearchGender}
                placeholder="Gender filter (optional)"
              />

              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Field
                    value={minAge}
                    onChangeText={setMinAge}
                    placeholder="Min age"
                    keyboardType="numeric"
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Field
                    value={maxAge}
                    onChangeText={setMaxAge}
                    placeholder="Max age"
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </Card>

            {renderPeople(tab)}

            {filteredProfiles.length === 0 && (
              <Text style={s.note}>
                No discoverable profiles match these filters yet.
              </Text>
            )}
          </>
        )}

        {/* FRIEND REQUESTS */}
        {tab === 'Requests' && (
          <>
            <Heading>Friend Requests</Heading>

            {requests.filter(r => r.status === 'pending').length === 0 && (
              <Card>
                <Text style={s.body}>
                  No pending requests right now.
                </Text>
              </Card>
            )}

            {requests
              .filter(r => r.status === 'pending')
              .map(req => {
                const sender = profiles.find(p => p.id === req.fromUid);

                return (
                  <Card key={req.id}>
                    <Text style={s.personName}>
                      {sender?.displayName || 'VYBORA member'}
                    </Text>

                    <Text style={s.muted}>
                      {req.type === 'dating'
                        ? 'Dating interest'
                        : 'Friendship request'}
                    </Text>

                    <Button
                      title="Accept request"
                      onPress={() => respondRequest(req, true)}
                    />

                    <Button
                      secondary
                      title="Decline request"
                      onPress={() => respondRequest(req, false)}
                    />
                  </Card>
                );
              })}
          </>
        )}

        {/* CHAT */}
        {tab === 'Chat' && (
          <>
            <Heading>
              {selectedChat
                ? selectedChat.otherName || 'Private Chat'
                : 'Your Chats'}
            </Heading>

            {selectedChat ? (
              <Card>
                <Button
                  secondary
                  title="Back to conversations"
                  onPress={() => setSelectedChat(null)}
                />

                {messages.map(m => (
                  <View
                    key={m.id}
                    style={[
                      s.bubble,
                      m.senderUid === user.uid
                        ? s.myBubble
                        : s.theirBubble
                    ]}
                  >
                    <Text style={s.body}>{m.text}</Text>
                  </View>
                ))}

                <Field
                  value={message}
                  onChangeText={setMessage}
                  placeholder="Write a message…"
                  multiline
                />

                <Button
                  title="Send message"
                  onPress={sendMessage}
                />
              </Card>
            ) : (
              <>
                {conversations.map(c => {
                  const otherUid = (c.members || []).find(
                    uid => uid !== user.uid
                  );

                  const otherProfile = profiles.find(
                    p => p.id === otherUid
                  );

                  return (
                    <Card key={c.id}>
                      <Text style={s.personName}>
                        {otherProfile?.displayName || 'Private conversation'}
                      </Text>

                      <Text style={s.muted}>
                        {c.lastMessage || 'No messages yet'}
                      </Text>

                      <Button
                        title="Open chat"
                        onPress={() =>
                          setSelectedChat({
                            ...c,
                            otherName:
                              otherProfile?.displayName || 'VYBORA member'
                          })
                        }
                      />
                    </Card>
                  );
                })}

                {conversations.length === 0 && (
                  <Text style={s.note}>
                    Your conversations will appear here.
                  </Text>
                )}
              </>
            )}
          </>
        )}

        {/* TRANSLATE */}
        {tab === 'Translate' && (
          <>
            <Heading>Message Translation</Heading>

            <Card>
              <Text style={s.note}>
                Live translation needs a translation provider
                and secure backend connection.
              </Text>

              <Field
                value={translationTarget}
                onChangeText={setTranslationTarget}
                placeholder="Target language"
              />

              <Field
                value={translationText}
                onChangeText={setTranslationText}
                placeholder="Text to translate"
                multiline
              />

              <Button
                title="Translate"
                onPress={requestTranslation}
              />

              {translated ? (
                <Text style={s.body}>{translated}</Text>
              ) : null}
            </Card>
          </>
        )}

        {/* PREMIUM */}
        {tab === 'Premium' && (
          <>
            <Heading>VYBORA Premium</Heading>

            <Card>
              <Text style={s.body}>
                Free users have limited discovery and messaging.
                Premium benefits depend on the active plan.
              </Text>

              {plans.map(p => (
                <View key={p.id} style={s.plan}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.personName}>
                      {p.name} · ₹{p.price}
                    </Text>

                    <Text style={s.muted}>
                      {p.duration} · {p.benefits}
                    </Text>
                  </View>

                  <Button
                    title="Pay by UPI"
                    onPress={() => buyPlan(p)}
                  />
                </View>
              ))}

              <Text style={s.note}>
                UPI payments remain pending until verified by
                a trusted admin/server. Do not share UPI PIN or OTP.
              </Text>
            </Card>
          </>
        )}

        {/* ADMIN */}
        {tab === 'Admin' && (
          <>
            <Heading>Admin Panel</Heading>

            {admin ? (
              <Card>
                <Text style={s.cardTitle}>
                  Administrator controls
                </Text>

                <Text style={s.note}>
                  Admin access requires Firebase custom claim
                  admin=true, assigned securely by the project owner.
                </Text>

                <Text style={s.formTitle}>Add Premium Plan</Text>

                <Field
                  value={planForm.name}
                  onChangeText={v =>
                    setPlanForm(f => ({ ...f, name: v }))
                  }
                  placeholder="Plan name"
                />

                <Field
                  value={planForm.price}
                  onChangeText={v =>
                    setPlanForm(f => ({ ...f, price: v }))
                  }
                  placeholder="Price INR"
                  keyboardType="numeric"
                />

                <Field
                  value={planForm.duration}
                  onChangeText={v =>
                    setPlanForm(f => ({ ...f, duration: v }))
                  }
                  placeholder="Duration"
                />

                <Field
                  value={planForm.benefits}
                  onChangeText={v =>
                    setPlanForm(f => ({ ...f, benefits: v }))
                  }
                  placeholder="Benefits"
                />

                <Button
                  title="Save plan"
                  onPress={addPlan}
                />

                <Text style={s.formTitle}>Publish offer</Text>

                <Field
                  value={offer}
                  onChangeText={setOffer}
                  placeholder="Offer text"
                  multiline
                />

                <Button
                  title="Publish offer"
                  onPress={acceptOffer}
                />

                <Button
                  secondary
                  title="Remove active offer"
                  onPress={removeOffer}
                />

                <Text style={s.formTitle}>Moderation</Text>

                <Button
                  secondary
                  title="Reports are stored in Firestore"
                  onPress={() =>
                    Alert.alert(
                      'Moderation',
                      'Review reports in Firebase Console until a protected moderation queue is added.'
                    )
                  }
                />
              </Card>
            ) : (
              <Card>
                <Text style={s.body}>
                  Admin access is not enabled for this account.
                  A secure custom claim must be assigned using
                  Firebase Admin SDK on a trusted server.
                </Text>
              </Card>
            )}
          </>
        )}

        <Text style={s.footer}>
          VYBORA • Chat · Connect · Date · 18+
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg
  },
  container: {
    padding: 18,
    paddingBottom: 42
  },
  brand: {
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: 5,
    color: COLORS.gold,
    textAlign: 'center',
    marginTop: 28
  },
  brandSmall: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 3,
    color: COLORS.gold
  },
  tagline: {
    color: '#d7b7ff',
    textAlign: 'center',
    fontSize: 11,
    letterSpacing: 1.5,
    marginBottom: 24
  },
  top: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  logout: {
    color: COLORS.gold,
    fontWeight: '800'
  },
  nav: {
    maxHeight: 48,
    marginHorizontal: 10,
    marginBottom: 8
  },
  navItem: {
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#7044a8',
    marginRight: 8
  },
  navActive: {
    backgroundColor: '#6d20b7'
  },
  navText: {
    color: '#fff',
    fontSize: 12
  },
  heading: {
    color: '#fff',
    fontSize: 23,
    fontWeight: '800',
    marginBottom: 14
  },
  card: {
    backgroundColor: COLORS.panel,
    borderColor: '#7044a8',
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14
  },
  cardTitle: {
    color: COLORS.gold,
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 10
  },
  body: {
    color: '#f5efff',
    fontSize: 14,
    lineHeight: 22
  },
  note: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8
  },
  input: {
    backgroundColor: '#160a27',
    borderWidth: 1,
    borderColor: '#68458c',
    borderRadius: 10,
    color: '#fff',
    padding: 12,
    marginBottom: 10,
    minHeight: 45
  },
  button: {
    backgroundColor: '#8b35d1',
    padding: 13,
    borderRadius: 12,
    marginTop: 8,
    alignItems: 'center'
  },
  secondary: {
    backgroundColor: '#49305f'
  },
  buttonText: {
    color: '#fff',
    fontWeight: '700',
    textAlign: 'center'
  },
  muted: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4
  },
  personName: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16
  },
  row: {
    flexDirection: 'row',
    gap: 8
  },
  plan: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 12
  },
  formTitle: {
    color: COLORS.gold,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 14,
    marginBottom: 8
  },
  bubble: {
    padding: 10,
    borderRadius: 12,
    marginVertical: 5,
    maxWidth: '88%'
  },
  myBubble: {
    backgroundColor: '#563080',
    alignSelf: 'flex-end'
  },
  theirBubble: {
    backgroundColor: '#352147',
    alignSelf: 'flex-start'
  },
  offerTitle: {
    color: COLORS.gold,
    fontSize: 17,
    fontWeight: '900',
    marginBottom: 8
  },
  offerText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700'
  },
  footer: {
    color: '#8e79a7',
    textAlign: 'center',
    marginTop: 16,
    fontSize: 11
  }
});
