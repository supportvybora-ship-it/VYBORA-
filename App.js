import React, {useState} from 'react';
import {SafeAreaView, View, Text, TouchableOpacity, ScrollView, TextInput, Alert, StyleSheet} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {auth, db, firebaseApp} from './firebase';

const initialPlans = [
  {id:'monthly', name:'Monthly', price:'49', duration:'1 month', benefits:'Ad-free • Premium filters', active:true},
  {id:'quarterly', name:'Quarterly', price:'129', duration:'3 months', benefits:'Ad-free • Premium filters • More discovery', active:true},
  {id:'yearly', name:'Yearly', price:'399', duration:'12 months', benefits:'All premium features', active:true}
];
const tabs = ['Home','Chat','Near Friends','Friendship','Dating','Translate','Premium','Admin'];

export default function App() {
  const [tab,setTab] = useState('Home');
  const [plans,setPlans] = useState(initialPlans);
  const [editing,setEditing] = useState(null);
  const [form,setForm] = useState({name:'',price:'',duration:'',benefits:'',active:true});

  const savePlan = async () => {
    if (!form.name.trim() || !form.price.trim() || !form.duration.trim()) {
      Alert.alert('Missing details','Plan name, price and duration are required.');
      return;
    }
    const updated = editing
      ? plans.map(p => p.id === editing ? {...p,...form} : p)
      : [...plans,{...form,id:'plan-'+Date.now()}];
    setPlans(updated);
    await AsyncStorage.setItem('vybora_plans', JSON.stringify(updated));
    setEditing(null);
    setForm({name:'',price:'',duration:'',benefits:'',active:true});
    Alert.alert('Saved','Plan saved on this device. Firebase is initialized; cloud plan sync is not enabled until secure admin rules are configured.');
  };

  const startEdit = p => {
    setEditing(p.id);
    setForm({name:p.name,price:p.price,duration:p.duration,benefits:p.benefits,active:p.active});
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Text style={s.brand}>VYBORA</Text>
        <Text style={s.tagline}>CONNECT PRIVATELY. MEET GLOBALLY.</Text>
        <View style={s.status}><Text style={s.statusText}>Firebase project: vybora-62370 • SDK initialized</Text></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.nav}>
          {tabs.map(t=><TouchableOpacity key={t} onPress={()=>{setTab(t);setEditing(null);}} style={[s.navItem,tab===t&&s.navActive]}><Text style={s.navText}>{t}</Text></TouchableOpacity>)}
        </ScrollView>
        <Text style={s.heading}>{tab==='Home'?'Connect Privately. Meet Globally.':tab}</Text>
        {tab==='Home' && <View style={s.card}>
          <Text style={s.cardTitle}>Welcome to VYBORA</Text>
          <Text style={s.body}>A global place for private conversations, friendship, dating and language connection.</Text>
          <Text style={s.note}>Firebase app connection is initialized. Authentication and database access still require secure app flows and Firestore rules.</Text>
        </View>}
        {tab==='Admin' && <View style={s.card}>
          <Text style={s.cardTitle}>Admin Panel – Premium Plan Editor</Text>
          <Text style={s.note}>Prototype editor. Admin login/authorization must be implemented before public use.</Text>
          {plans.map(p=><View key={p.id} style={s.plan}>
            <View style={{flex:1}}>
              <Text style={s.planName}>{p.name} · ₹{p.price}</Text>
              <Text style={s.muted}>{p.duration} · {p.active?'Active':'Inactive'}</Text>
              <Text style={s.muted}>{p.benefits}</Text>
            </View>
            <TouchableOpacity style={s.smallButton} onPress={()=>startEdit(p)}><Text style={s.buttonText}>Edit</Text></TouchableOpacity>
          </View>)}
          <Text style={s.formTitle}>{editing?'Edit plan':'Add new plan'}</Text>
          {['name','price','duration','benefits'].map(k=><TextInput key={k} value={form[k]} onChangeText={v=>setForm({...form,[k]:v})} placeholder={k==='name'?'Plan name':k==='price'?'Price in INR':k==='duration'?'Duration':'Benefits'} placeholderTextColor="#a89bbd" keyboardType={k==='price'?'numeric':'default'} style={s.input}/>)}
          <TouchableOpacity style={s.primary} onPress={savePlan}><Text style={s.buttonText}>{editing?'Save changes':'Add plan'}</Text></TouchableOpacity>
          {editing && <TouchableOpacity style={s.secondary} onPress={()=>{setEditing(null);setForm({name:'',price:'',duration:'',benefits:'',active:true});}}><Text style={s.buttonText}>Cancel</Text></TouchableOpacity>}
        </View>}
        {tab!=='Home' && tab!=='Admin' && <View style={s.card}>
          <Text style={s.cardTitle}>{tab}</Text>
          <Text style={s.body}>{tab==='Premium'?'Premium plan preview. Live payments and subscription entitlements are not connected yet.':`The ${tab} module is a planned feature; live functionality still needs implementation and testing.`}</Text>
          {tab==='Premium' && plans.filter(p=>p.active).map(p=><View key={p.id} style={s.plan}><View><Text style={s.planName}>{p.name}</Text><Text style={s.price}>₹{p.price}</Text><Text style={s.muted}>{p.duration} · {p.benefits}</Text></View></View>)}
        </View>}
        <Text style={s.footer}>VYBORA • Chat · Connect · Date</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#100522'},container:{padding:20,paddingBottom:50},
 brand:{fontSize:38,fontWeight:'900',letterSpacing:4,color:'#f5c85b',textAlign:'center',marginTop:18},
 tagline:{color:'#d7b7ff',textAlign:'center',fontSize:11,letterSpacing:1.5,marginBottom:12},
 status:{backgroundColor:'#183b2c',padding:9,borderRadius:9,marginBottom:16},statusText:{color:'#baf4d0',fontSize:11,textAlign:'center'},
 nav:{maxHeight:48,marginBottom:20},navItem:{paddingVertical:10,paddingHorizontal:13,borderRadius:22,borderWidth:1,borderColor:'#7044a8',marginRight:8},navActive:{backgroundColor:'#6d20b7'},navText:{color:'#fff',fontSize:12},
 heading:{color:'#fff',fontSize:23,fontWeight:'800',marginBottom:16},
 card:{backgroundColor:'#211039',borderColor:'#7044a8',borderWidth:1,borderRadius:18,padding:17,marginBottom:20},
 cardTitle:{color:'#f5c85b',fontSize:20,fontWeight:'800',marginBottom:10},body:{color:'#f5efff',fontSize:15,lineHeight:23},note:{color:'#c4a9df',fontSize:12,lineHeight:19,marginTop:8},
 plan:{flexDirection:'row',alignItems:'center',borderTopWidth:1,borderTopColor:'#49305f',paddingVertical:13,gap:10},planName:{color:'#fff',fontWeight:'700',fontSize:15},muted:{color:'#c4b3d7',fontSize:12,marginTop:3},price:{color:'#f5c85b',fontSize:21,fontWeight:'800'},
 smallButton:{backgroundColor:'#7432bd',paddingVertical:9,paddingHorizontal:14,borderRadius:10},buttonText:{color:'#fff',fontWeight:'700',textAlign:'center'},
 formTitle:{color:'#f5c85b',fontSize:17,fontWeight:'800',marginTop:15,marginBottom:10},
 input:{backgroundColor:'#160a27',borderWidth:1,borderColor:'#68458c',borderRadius:10,color:'#fff',padding:12,marginBottom:10},
 primary:{backgroundColor:'#8b35d1',padding:14,borderRadius:12,marginTop:5},secondary:{backgroundColor:'#49305f',padding:12,borderRadius:12,marginTop:8},
 footer:{color:'#8e79a7',textAlign:'center',marginTop:15,fontSize:12}
});
