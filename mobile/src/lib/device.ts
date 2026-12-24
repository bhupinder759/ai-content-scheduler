import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { Alert } from 'react-native';

/** Saves the picture to the phone's gallery. */
export async function saveImage(url: string): Promise<string> {
  const { granted } = await requestPermissionsAsync(true, ['photo']);
  if (!granted) throw new Error('Allow access to photos to save the image');
  const file = await File.downloadFileAsync(url, new File(Paths.cache, `content-${Date.now()}.jpg`));
  await Asset.create(file.uri);
  return 'Saved to your gallery';
}

export const confirm = (title: string, message: string, action: string) =>
  new Promise<boolean>((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Keep', style: 'cancel', onPress: () => resolve(false) },
        { text: action, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
