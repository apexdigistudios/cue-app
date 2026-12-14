import Markdown, { type ASTNode, type RenderRules } from 'react-native-markdown-display';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useCueTheme } from '@/theme/ThemeProvider';
import { tokens } from '@/theme/tokens';

const tableRules: RenderRules = {
  table: (node: ASTNode, children, _parents, styles) => (
    <ScrollView
      key={node.key}
      horizontal
      showsHorizontalScrollIndicator
      style={styles.tableScroll}
      contentContainerStyle={styles.tableScrollContent}>
      <View style={styles._VIEW_SAFE_table}>{children}</View>
    </ScrollView>
  ),
  code_block: (node: ASTNode, _children, _parents, styles) => (
    <View key={node.key} style={styles._VIEW_SAFE_code_block_container}>
      <Text selectable style={styles.code_block}>
        {node.content.replace(/\n$/, '')}
      </Text>
    </View>
  ),
  fence: (node: ASTNode, _children, _parents, styles) => (
    <View key={node.key} style={styles._VIEW_SAFE_fence_container}>
      <Text selectable style={styles.fence}>
        {node.content.replace(/\n$/, '')}
      </Text>
    </View>
  ),
  th: (node: ASTNode, children, _parents, styles) => (
    <View key={node.key} style={styles._VIEW_SAFE_th}>
      <Text style={styles.thText}>{children}</Text>
    </View>
  ),
  td: (node: ASTNode, children, _parents, styles) => (
    <View key={node.key} style={styles._VIEW_SAFE_td}>
      <Text style={styles.tdText}>{children}</Text>
    </View>
  ),
};

export function RichMessageContent({ content }: { content: string }) {
  const { theme } = useCueTheme();
  const markdownStyles = StyleSheet.create({
    body: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.body,
      fontSize: tokens.typography.size.body,
      lineHeight: 23,
    },
    text: { color: theme.textPrimary },
    paragraph: { marginTop: 0, marginBottom: 8, lineHeight: 23 },
    heading1: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.displayMedium,
      fontSize: 24,
      lineHeight: 31,
      marginTop: 5,
      marginBottom: 8,
    },
    heading2: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.displayMedium,
      fontSize: 20,
      lineHeight: 27,
      marginTop: 5,
      marginBottom: 7,
    },
    heading3: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.bodyBold,
      fontSize: 17,
      marginTop: 4,
      marginBottom: 6,
    },
    strong: { color: theme.textPrimary, fontFamily: tokens.typography.fontFamily.bodyBold },
    em: { color: theme.textPrimary, fontStyle: 'italic' },
    bullet_list: { marginTop: 2, marginBottom: 8 },
    ordered_list: { marginTop: 2, marginBottom: 8 },
    list_item: { marginBottom: 3 },
    bullet_list_icon: { color: theme.accentPrimary, marginLeft: 2, marginRight: 8 },
    ordered_list_icon: { color: theme.accentPrimary, marginLeft: 2, marginRight: 8 },
    bullet_list_content: { flex: 1 },
    ordered_list_content: { flex: 1 },
    code_inline: {
      color: theme.textPrimary,
      backgroundColor: theme.surface,
      borderColor: theme.borderSubtle,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: tokens.radius.sm,
      paddingHorizontal: 5,
      fontFamily: tokens.typography.fontFamily.mono,
      fontSize: 12,
    },
    code_block: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.mono,
      fontSize: 12,
      lineHeight: 18,
    },
    fence: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.mono,
      fontSize: 12,
      lineHeight: 18,
    },
    code_block_container: {
      padding: tokens.spacing.md,
      marginVertical: tokens.spacing.xs,
      borderRadius: tokens.radius.md,
      borderCurve: 'continuous',
      backgroundColor: theme.surface,
      borderColor: theme.borderSubtle,
      borderWidth: StyleSheet.hairlineWidth,
    },
    fence_container: {
      padding: tokens.spacing.md,
      marginVertical: tokens.spacing.xs,
      borderRadius: tokens.radius.md,
      borderCurve: 'continuous',
      backgroundColor: theme.surface,
      borderColor: theme.borderSubtle,
      borderWidth: StyleSheet.hairlineWidth,
    },
    table: {
      overflow: 'hidden',
      borderRadius: tokens.radius.md,
      borderCurve: 'continuous',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderSubtle,
    },
    thead: { backgroundColor: theme.surfaceElevated },
    tbody: { backgroundColor: theme.surface },
    tr: {
      flexDirection: 'row',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderSubtle,
    },
    th: {
      minWidth: 112,
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderSubtle,
    },
    td: {
      minWidth: 112,
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderColor: theme.borderSubtle,
    },
    thText: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.bodyBold,
      fontSize: 12,
      lineHeight: 17,
    },
    tdText: {
      color: theme.textPrimary,
      fontFamily: tokens.typography.fontFamily.body,
      fontSize: 12,
      lineHeight: 17,
    },
    tableScroll: { maxWidth: '100%', marginVertical: tokens.spacing.xs },
    tableScrollContent: { flexGrow: 1 },
    blockquote: {
      borderLeftWidth: 2,
      borderColor: theme.accentPrimary,
      backgroundColor: theme.surface,
      paddingHorizontal: 10,
      marginVertical: 5,
    },
    hr: { backgroundColor: theme.borderSubtle, height: StyleSheet.hairlineWidth },
    link: { color: theme.accentPrimary, textDecorationLine: 'underline' },
  });

  return <Markdown rules={tableRules} style={markdownStyles}>{content}</Markdown>;
}
