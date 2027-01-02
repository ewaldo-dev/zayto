import React, { useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { X } from "lucide-react-native";
import { SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { RADII } from "../../theme/tokens";
import { WordRow } from "../../db/schema";
import {
  evaluatePhoneticTyping,
  PhoneticTypingResult,
  TypingVerdict,
} from "../../engine/suraytLinguistics";

interface PhoneticTypeInputProps {
  word: WordRow;
  /** Small line under the prompt, such as the number and gender of a form. */
  promptDetailNl?: string;
  disabled: boolean;
  /** Passed by the screen, which already tracks the keyboard for its own layout. */
  isKeyboardVisible: boolean;
  onSubmit: (result: PhoneticTypingResult) => void;
  /** Optional strict evaluator (e.g. paradigm typing check against sibling forms). */
  evaluateInput?: (userInput: string) => PhoneticTypingResult;
  examMode?: boolean;
  keepKeyboardOpen?: boolean;
}

export const PhoneticTypeInput: React.FC<PhoneticTypeInputProps> = ({
  word,
  promptDetailNl,
  disabled,
  isKeyboardVisible,
  onSubmit,
  evaluateInput,
  examMode = false,
  keepKeyboardOpen = false,
}) => {
  const theme = useSuryoyeTheme();
  const [value, setValue] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [verdict, setVerdict] = useState<TypingVerdict | null>(null);
  const [prevWordId, setPrevWordId] = useState(word.id);

  if (prevWordId !== word.id) {
    setPrevWordId(word.id);
    setValue("");
    setVerdict(null);
  }

  const canCheck = value.trim().length > 0;

  const handleCheck = () => {
    if (disabled || !canCheck) return;
    if (!keepKeyboardOpen) {
      Keyboard.dismiss();
    }
    const res = evaluateInput ? evaluateInput(value) : evaluatePhoneticTyping(value, word);
    setVerdict(res.verdict);
    onSubmit(res);
  };

  const handleClear = () => {
    if (disabled) return;
    triggerSelectionHaptic();
    setValue("");
  };

  let inputBorderColor: string = isFocused ? theme.oliveText : theme.inputBorder;
  let inputBgColor: string = theme.surfaceElevated;

  if (disabled && verdict) {
    if (verdict === "exact") {
      inputBorderColor = theme.olive;
      inputBgColor = theme.oliveSoft;
    } else if (verdict === "almost") {
      inputBorderColor = theme.saffronIndicator;
      inputBgColor = theme.surfaceElevated;
    } else {
      inputBorderColor = theme.error;
      inputBgColor = theme.primarySoft;
    }
  }

  return (
    <View style={styles.wrapper}>
      <SurfaceCard
        tone="elevated"
        padding={isKeyboardVisible ? "sm" : "lg"}
        style={[styles.promptCard, isKeyboardVisible && styles.promptCardCompact]}
      >
        <Text selectable={false} style={[styles.promptNl, { color: theme.textPrimary }]}>
          {word.translationNl}
        </Text>
        {promptDetailNl && (
          <Text selectable={false} style={[styles.promptDetail, { color: theme.textSecondary }]}>
            {promptDetailNl}
          </Text>
        )}
      </SurfaceCard>

      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: inputBgColor,
            borderColor: inputBorderColor,
          },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={setValue}
          editable={!disabled}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder="Typ in Surayt..."
          placeholderTextColor={theme.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          returnKeyType="done"
          submitBehavior={keepKeyboardOpen ? "submit" : "blurAndSubmit"}
          onSubmitEditing={handleCheck}
          underlineColorAndroid="transparent"
          style={[styles.inputField, { color: theme.textPrimary }]}
        />

        {value.length > 0 && !disabled && (
          <Pressable
            onPress={handleClear}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Wis invoer"
            style={[styles.clearBtn, { backgroundColor: theme.surface }]}
          >
            <X size={14} color={theme.textSecondary} />
          </Pressable>
        )}
      </View>

      {!examMode && (
        <Text style={[styles.helperText, { color: theme.textMuted }]}>
          Bijv. slomo of shlomo (accenten niet nodig)
        </Text>
      )}

      {!disabled && (
        <SuryoyeButton
          label="Controleer"
          disabled={!canCheck}
          onPress={handleCheck}
          style={styles.checkBtn}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
  },
  promptCard: {
    alignItems: "center",
    marginBottom: 16,
  },
  promptCardCompact: {
    marginBottom: 10,
  },
  promptNl: {
    width: "100%",
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
    lineHeight: 31,
    textAlign: "center",
    includeFontPadding: true,
  },
  promptDetail: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADII.inner,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  inputField: {
    flex: 1,
    paddingVertical: 14,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 16,
  },
  clearBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  helperText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  checkBtn: {
    marginTop: 4,
  },
});
