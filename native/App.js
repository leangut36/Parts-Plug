import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { validateSellerProfile } from './lib/seller-profile';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const supabase = url && key ? createClient(url, key, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
}) : null;

const initial = { display_name: '', bio: '', specialty: '', fulfillment_method: 'shipping', handling_days: '3' };

export default function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).finally(() => setLoading(false));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    let alive = true;
    supabase.from('seller_profiles').select('display_name,bio,specialty,fulfillment_method,handling_days')
      .eq('user_id', session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) Alert.alert('Profile unavailable', error.message);
        if (data) setProfile({ ...initial, ...data, handling_days: String(data.handling_days) });
      });
    return () => { alive = false; };
  }, [session?.user?.id]);

  async function authenticate(mode) {
    if (!supabase) return Alert.alert('Configuration needed', 'Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in native/.env.');
    setSaving(true);
    try {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (!result.data.session) Alert.alert('Check your email', 'Confirm your email, then sign in to continue.');
      else setSession(result.data.session);
    } catch (error) { Alert.alert('Authentication failed', error.message); }
    finally { setSaving(false); }
  }

  async function saveProfile() {
    const checked = validateSellerProfile(profile);
    if (!checked.ok) return Alert.alert('Check your shop details', checked.error);
    setSaving(true);
    try {
      const { error } = await supabase.from('seller_profiles').upsert({
        user_id: session.user.id,
        ...checked.value
      }, { onConflict: 'user_id' });
      if (error) throw error;
      setSaved(true);
      Alert.alert('Shop profile saved', 'Your seller profile is now available to the PartsPlug marketplace.');
    } catch (error) { Alert.alert('Could not save profile', error.message); }
    finally { setSaving(false); }
  }

  const update = (field, value) => { setSaved(false); setProfile(current => ({ ...current, [field]: value })); };
  if (loading) return <SafeAreaView style={styles.center}><ActivityIndicator color="#d7ff55" /></SafeAreaView>;

  return <SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.brand}>PARTSPLUG<Text style={styles.dot}>.</Text></Text>
        <Text style={styles.kicker}>SELLER STUDIO · NATIVE PREVIEW</Text>
        {!session ? <>
          <Text style={styles.heading}>Sign in to start selling.</Text>
          <Text style={styles.muted}>Use your existing PartsPlug account. Seller setup is saved to your Supabase profile.</Text>
          <Field label="EMAIL" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <Field label="PASSWORD" value={password} onChangeText={setPassword} secureTextEntry />
          <Action title="Sign in" onPress={() => authenticate('login')} disabled={saving} />
          <Action title="Create account" secondary onPress={() => authenticate('signup')} disabled={saving} />
        </> : <>
          <Text style={styles.heading}>Build your seller profile.</Text>
          <Text style={styles.muted}>Tell buyers what you sell and how quickly you ship. You can update these details later.</Text>
          <Field label="SHOP NAME" value={profile.display_name} onChangeText={v => update('display_name', v)} placeholder="e.g. Northern VA Performance" />
          <Field label="ABOUT YOUR SHOP" value={profile.bio} onChangeText={v => update('bio', v)} placeholder="What should buyers know?" multiline />
          <Field label="SPECIALTY" value={profile.specialty} onChangeText={v => update('specialty', v)} placeholder="BMW, Honda, wheels, OEM parts…" />
          <Text style={styles.label}>FULFILLMENT</Text>
          <View style={styles.choices}>
            {['shipping', 'local_pickup', 'both'].map(v => <Pressable key={v} onPress={() => update('fulfillment_method', v)} style={[styles.choice, profile.fulfillment_method === v && styles.selected]}><Text style={styles.choiceText}>{v === 'local_pickup' ? 'Pickup' : v === 'both' ? 'Both' : 'Shipping'}</Text></Pressable>)}
          </View>
          <Field label="HANDLING TIME (DAYS)" value={profile.handling_days} onChangeText={v => update('handling_days', v)} keyboardType="number-pad" />
          <Action title={saving ? 'Saving…' : 'Save seller profile'} onPress={saveProfile} disabled={saving} />
          {saved && <Text style={styles.success}>✓ Profile saved</Text>}
          <Action title="Sign out" secondary onPress={() => supabase.auth.signOut()} />
        </>}
        <Text style={styles.footer}>Test mode only · No payments · No shipping labels · Your existing RLS policies protect profile writes.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function Field({ label, ...props }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor="#777" style={[styles.input, props.multiline && styles.multiline]} {...props} /></View>;
}
function Action({ title, onPress, secondary, disabled }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.secondary, disabled && styles.disabled]}><Text style={styles.actionText}>{title}</Text></Pressable>;
}
const styles = StyleSheet.create({
  flex:{flex:1},screen:{flex:1,backgroundColor:'#111'},center:{flex:1,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},content:{padding:24,paddingTop:36,paddingBottom:60},brand:{fontSize:29,fontWeight:'900',letterSpacing:-1.5,color:'#f4f4ee'},dot:{color:'#d7ff55'},kicker:{color:'#d7ff55',fontSize:10,letterSpacing:2,marginTop:8,marginBottom:38},heading:{color:'#fff',fontSize:32,fontWeight:'800',letterSpacing:-1,lineHeight:38},muted:{color:'#aaa',fontSize:14,lineHeight:22,marginTop:10,marginBottom:26},field:{marginBottom:18},label:{color:'#aaa',fontSize:10,fontWeight:'800',letterSpacing:1.5,marginBottom:8},input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:15,color:'#fff',fontSize:16,borderRadius:8},multiline:{minHeight:105,textAlignVertical:'top'},choices:{flexDirection:'row',gap:8,marginBottom:20},choice:{flex:1,padding:13,borderWidth:1,borderColor:'#393939',borderRadius:8,alignItems:'center'},selected:{borderColor:'#d7ff55',backgroundColor:'#292f1a'},choiceText:{color:'#fff',fontWeight:'700'},action:{backgroundColor:'#d7ff55',padding:16,borderRadius:8,alignItems:'center',marginTop:10},secondary:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444'},actionText:{color:'#111',fontWeight:'900'},disabled:{opacity:.5},success:{color:'#d7ff55',marginTop:14,fontWeight:'700'},footer:{color:'#777',fontSize:11,lineHeight:17,marginTop:38}
});
