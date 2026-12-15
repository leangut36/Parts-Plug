import React, { useState } from 'react';
import { Alert, Platform, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { expoPushTokenRow } from './lib/push-registration';

export default function PushNotifications({ supabase, userId }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('Push alerts are optional. Enable them to prepare this device for order and message updates.');
  async function enable() {
    if (busy) return;
    if (!Device.isDevice) {
      setMessage('Push registration requires a physical iPhone or Android device; simulators are not supported.');
      return;
    }
    const projectId = Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) {
      setMessage('EAS project ID is not configured yet. Link the app with EAS before registering push tokens.');
      return;
    }
    setBusy(true);
    try {
      if (Platform.OS === 'android') {\n        await Notifications.setNotificationChannelAsync('default', { name: 'PartsPlug updates', importance: Notifications.AndroidImportance.DEFAULT });\n      }\n      const current = await Notifications.getPermissionsAsync();
      let status = current.status;
      if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
      if (status !== 'granted') {
        setMessage('Notifications are disabled in device settings. You can enable them there and try again.');
        return;
      }
      const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
      const row = expoPushTokenRow(userId, tokenResult.data, Platform.OS, Device.deviceName || '');
      if (!row.ok) throw new Error(row.error);
      const { error } = await supabase.from('expo_push_tokens').upsert(row.value, { onConflict: 'user_id,expo_push_token' });
      if (error) throw error;
      setMessage('This device is registered for PartsPlug push notifications.');
    } catch (error) {
      setMessage(error.message || 'Could not register this device.');
      Alert.alert('Push registration failed', error.message || 'Please try again.');
    } finally { setBusy(false); }
  }
  return <View style={{marginTop:28,padding:16,borderWidth:1,borderColor:'#393939',borderRadius:10}}>
    <Text style={{color:'#d7ff55',fontWeight:'900',fontSize:16}}>PUSH NOTIFICATIONS</Text>
    <Text accessibilityLiveRegion="polite" style={{color:'#aaa',fontSize:13,lineHeight:20,marginTop:8}}>{message}</Text>
    <Text accessibilityRole="button" onPress={enable} style={{backgroundColor:'#d7ff55',color:'#111',fontWeight:'900',textAlign:'center',padding:14,borderRadius:8,marginTop:12}}>{busy ? 'Registering device…' : 'Enable push notifications'}</Text>
  </View>;
}
