Writing
import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity,
  ScrollView, Alert, StyleSheet, ActivityIndicator,
  Linking, KeyboardAvoidingView, Platform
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

// VYBORA LUXURY DESIGN
const C = {
  bg: '#F7F5F0',
  white: '#FFFFFF',
  gold: '#B18B45',
  goldLight: '#E8D8B5',
  dark: '#24221E',
  text: '#302D28',
  muted: '#89847A',
  border: '#E9E3D8',
  green: '#476B55',
  danger: '#A34D45'
};

const UPI_ID = 'girdharisharma185@ybl';

const DEFAULT_PLANS = [
  { id: 'monthly', name: 'Monthly', price: 49, duration: '1 month', benefits: 'Ad-free • Premium filters' },
  { id: 'quarterly', name: 'Quarterly', price: 129, duration: '3 months', benefits: 'Ad-free • More discovery' },
  { id: 'yearly', name: 'Yearly', price: 399, duration: '12 months', benefits: 'All premium features' }
];

const NAV = [
  { id: 'Home', icon: '⌂', label: 'Home' },
  { id: 'Discover', icon: '⌕', label: 'Discover' },
  { id: 'Chat', icon: '▤', label: 'Chats' },
  { id: 'Premium', icon: '♛', label: 'Premium' },
  { id: 'Profile', icon: '◎', label: 'Profile' }
];
