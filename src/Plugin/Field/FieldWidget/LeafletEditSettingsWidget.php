<?php

declare(strict_types=1);

namespace Drupal\leaflet_edit\Plugin\Field\FieldWidget;

use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\Field\Attribute\FieldWidget;
use Drupal\Core\Field\FieldDefinitionInterface;
use Drupal\Core\Field\FieldItemListInterface;
use Drupal\Core\Field\WidgetBase;
use Drupal\Core\Form\FormStateInterface;
use Drupal\Core\StringTranslation\TranslatableMarkup;
use Drupal\leaflet_edit\LeafletEditSettingsFormTrait;
use Drupal\leaflet_edit\Plugin\Field\FieldFormatter\LeafletEditFormatter;
use Drupal\node\NodeInterface;
use Symfony\Component\DependencyInjection\ContainerInterface;

/**
 * Edits the per-map Leaflet Edit preferences.
 *
 * Renders the exact same sections as the content type display settings
 * (see LeafletEditSettingsFormTrait), minus the tools section and the
 * control position selects, which keep their dedicated fields
 * (field_leaflet_tools, field_leaflet_geoman_pos,
 * field_leaflet_locate_pos), plus a per-trace label overrides section
 * (this map only: inherit, rebuild from attributes, or literal text).
 * Values are stored as a JSON object; on save, only the rendered
 * sections are stored (round-trip stable). An empty field inherits
 * everything from the content type.
 */
#[FieldWidget(
  id: 'leaflet_edit_settings_widget',
  label: new TranslatableMarkup('Leaflet Edit settings'),
  description: new TranslatableMarkup('Same preferences as the content type display settings, minus tools and positions (dedicated fields).'),
  field_types: ['leaflet_edit_settings'],
)]
class LeafletEditSettingsWidget extends WidgetBase {

  use LeafletEditSettingsFormTrait;

  public function __construct(
    $plugin_id,
    $plugin_definition,
    FieldDefinitionInterface $field_definition,
    array $settings,
    array $third_party_settings,
    protected EntityTypeManagerInterface $entityTypeManager,
  ) {
    parent::__construct($plugin_id, $plugin_definition, $field_definition, $settings, $third_party_settings);
  }

  /**
   * {@inheritdoc}
   */
  public static function create(ContainerInterface $container, array $configuration, $plugin_id, $plugin_definition): static {
    return new static(
      $plugin_id,
      $plugin_definition,
      $configuration['field_definition'],
      $configuration['settings'],
      $configuration['third_party_settings'],
      $container->get('entity_type.manager'),
    );
  }

  /**
   * {@inheritdoc}
   */
  public function formElement(FieldItemListInterface $items, $delta, array $element, array &$form, FormStateInterface $form_state): array {
    $stored = [];
    $raw = isset($items[$delta]) ? trim((string) ($items[$delta]->value ?? '')) : '';
    if ($raw !== '') {
      $decoded = json_decode($raw, TRUE);
      if (is_array($decoded)) {
        $stored = $decoded;
      }
    }
    // Effective values first (formatter defaults < content type display
    // < stored node values), mirroring the render-time resolution, so
    // the form always shows what will actually run on the map.
    $defaults = LeafletEditFormatter::defaultSettings()['leaflet_edit'] ?? [];
    $merged = array_replace_recursive($defaults, $this->getDisplayLeafletEditSettings(), $stored);

    $element += [
      '#type' => 'container',
      '#tree' => TRUE,
      '#attributes' => ['class' => ['leaflet-edit-settings-widget']],
    ];
    $element['leaflet'] = $this->buildLeafletSection($merged);
    $element['locatecontrol'] = $this->buildLocateControlSection($merged);
    $element['geoman'] = $this->buildGeomanSection($merged);
    $element['turf'] = $this->buildTurfSection($merged);
    $element['arrowheads'] = $this->buildArrowheadsSection($merged);
    // Positions keep their dedicated select fields: never rendered nor
    // stored here (round-trip stable by construction).
    unset($element['locatecontrol']['position'], $element['geoman']['position']);
    // Per-trace label overrides (this map only): built from the stored
    // 'labels' section, not from the display (meaningless at content
    // type level: traces vary per node).
    $element['labels'] = $this->buildLabelsSection($items, $stored['labels'] ?? []);
    return $element;
  }

  /**
   * {@inheritdoc}
   */
  public function massageFormValues(array $values, array $form, FormStateInterface $form_state): array {
    $values = array_values($values);
    $first = reset($values);
    if (!is_array($first) || $first === []) {
      return [];
    }
    // Only the rendered sections (same keys as the content type form,
    // minus tools and positions, plus the per-trace label overrides).
    $allowed = ['leaflet', 'locatecontrol', 'geoman', 'turf', 'arrowheads', 'labels'];
    $sections = array_intersect_key($first, array_flip($allowed));
    if (isset($sections['labels'])) {
      $sections['labels'] = $this->sanitizeLabelOverrides($sections['labels']);
    }
    if ($sections === []) {
      return [];
    }
    $json = json_encode($sections, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === FALSE || $json === '') {
      return [];
    }
    return [['value' => $json]];
  }

  /**
   * Sanitizes the per-trace label overrides (tid => config).
   *
   * @param mixed $labels
   *   Raw submitted labels section.
   *
   * @return array
   *   Clean map of trace IDs to ['mode' => 'attrs'|'literal', ...].
   *   'inherit'/empty entries are dropped (absent = inherit).
   */
  protected function sanitizeLabelOverrides(mixed $labels): array {
    $clean = [];
    if (!is_array($labels)) {
      return $clean;
    }
    foreach ($labels as $tid => $row) {
      $tid = (int) $tid;
      if ($tid <= 0 || !is_array($row)) {
        continue;
      }
      $mode = (string) ($row['mode'] ?? 'inherit');
      if (!in_array($mode, ['attrs', 'literal'], TRUE)) {
        continue;
      }
      if ($mode === 'attrs') {
        $attrs = [];
        foreach ((array) ($row['attrs'] ?? []) as $key => $checked) {
          if (empty($checked) && $checked !== '0' && $checked !== 0) {
            continue;
          }
          $name = trim((string) $key);
          if ($name !== '' && $name[0] !== '_' && !in_array($name, $attrs, TRUE)) {
            $attrs[] = $name;
          }
        }
        if ($attrs === []) {
          continue;
        }
        $clean[$tid] = [
          'mode' => 'attrs',
          'attrs' => array_slice($attrs, 0, 20),
          'sep' => mb_substr((string) ($row['sep'] ?? ' '), 0, 16),
        ];
      }
      else {
        $literal = trim((string) ($row['literal'] ?? ''));
        if ($literal === '') {
          continue;
        }
        $clean[$tid] = [
          'mode' => 'literal',
          'literal' => mb_substr($literal, 0, 255),
        ];
      }
    }
    return $clean;
  }

  /**
   * Builds the per-trace label overrides section for this map.
   *
   * One sub-form per attached trace: inherit the import label (default),
   * rebuild it from one or several attributes (concatenated, empties
   * skipped; per part for grouped traces), or force a literal string.
   * Stored under the 'labels' key (tid => config), applied client-side
   * at render time (panel entries, tooltips, popups).
   *
   * @param \Drupal\Core\Field\FieldItemListInterface $items
   *   The settings field items (entity = the edited node).
   * @param mixed $stored
   *   The stored 'labels' section (array tid => config).
   *
   * @return array
   *   The section form element.
   */
  protected function buildLabelsSection(FieldItemListInterface $items, mixed $stored): array {
    $element = [
      '#type' => 'details',
      '#title' => $this->t('Labels par trace (cette carte)'),
      '#description' => $this->t('Par défaut chaque trace garde son label d’import. Sinon : reconstruit depuis un ou plusieurs attributs (concaténés dans l’ordre, vides ignorés — par partie pour les couches groupées), ou texte libre. Vide = héritage.'),
    ];
    if (!is_array($stored)) {
      $stored = [];
    }
    $traces = $this->loadNodeTraces($items);
    if ($traces === []) {
      $element['empty'] = [
        '#markup' => '<p>' . $this->t('Aucune trace rattachée à cette carte pour l’instant.') . '</p>',
      ];
      $element['#open'] = FALSE;
      return $element;
    }
    $element['#open'] = $stored !== [];
    foreach ($traces as $trace) {
      $tid = (int) $trace->id();
      $cfg = $stored[$tid] ?? $stored[(string) $tid] ?? [];
      $mode = is_array($cfg) ? (string) ($cfg['mode'] ?? 'inherit') : 'inherit';
      if (!in_array($mode, ['inherit', 'attrs', 'literal'], TRUE)) {
        $mode = 'inherit';
      }
      $keys = $this->traceLabelKeys($trace);
      $geom = '';
      try {
        $geom = trim((string) ($trace->get('geom_type')->value ?? ''));
      }
      catch (\Exception) {
      }
      $title = '#' . $tid . ' ' . $trace->label();
      if ($geom !== '') {
        $title .= ' · ' . $geom;
      }
      if ($mode !== 'inherit') {
        $title .= ' — ' . $this->t('personnalisé');
      }
      $row = [
        '#type' => 'details',
        '#title' => $title,
        '#open' => $mode !== 'inherit',
      ];
      $row['mode'] = [
        '#type' => 'select',
        '#title' => $this->t('Label'),
        '#options' => [
          'inherit' => $this->t('Hériter (label d’import)'),
          'attrs' => $this->t('Depuis des attributs'),
          'literal' => $this->t('Texte libre'),
        ],
        '#default_value' => $mode,
      ];
      if ($keys !== []) {
        $row['attrs'] = [
          '#type' => 'checkboxes',
          '#title' => $this->t('Attributs du label (concaténés dans cet ordre, vides ignorés)'),
          '#options' => array_combine($keys, $keys),
          '#default_value' => array_values(array_intersect($keys, array_map('strval', (array) (is_array($cfg) ? ($cfg['attrs'] ?? []) : [])))),
        ];
      }
      else {
        $row['attrs'] = [
          '#markup' => '<p>' . $this->t('Aucun attribut sur cette trace.') . '</p>',
        ];
      }
      $row['sep'] = [
        '#type' => 'textfield',
        '#title' => $this->t('Séparateur de concaténation'),
        '#default_value' => is_array($cfg) && isset($cfg['sep']) ? (string) $cfg['sep'] : ' ',
        '#size' => 8,
        '#maxlength' => 16,
      ];
      $row['literal'] = [
        '#type' => 'textfield',
        '#title' => $this->t('Texte libre'),
        '#default_value' => is_array($cfg) && isset($cfg['literal']) ? (string) $cfg['literal'] : '',
        '#maxlength' => 255,
      ];
      $element[$tid] = $row;
    }
    return $element;
  }

  /**
   * Loads the traces attached to the edited node (bounded).
   *
   * @return \Drupal\geofile_field\Entity\GeofileTrace[]
   *   Traces in node reference order (max 200).
   */
  protected function loadNodeTraces(FieldItemListInterface $items): array {
    try {
      $entity = $items->getEntity();
      if (!$entity instanceof NodeInterface || !$entity->hasField('field_geofile_traces')) {
        return [];
      }
      $tids = [];
      foreach ($entity->get('field_geofile_traces') as $item) {
        $tid = (int) ($item->target_id ?? 0);
        if ($tid > 0 && !in_array($tid, $tids, TRUE)) {
          $tids[] = $tid;
        }
      }
      if ($tids === []) {
        return [];
      }
      $traces = $this->entityTypeManager->getStorage('geofile_trace')->loadMultiple(array_slice($tids, 0, 200));
      $ordered = [];
      foreach ($tids as $tid) {
        if (isset($traces[$tid])) {
          $ordered[$tid] = $traces[$tid];
        }
      }
      return $ordered;
    }
    catch (\Exception) {
      return [];
    }
  }

  /**
   * Lists the usable attribute keys of a trace for label building.
   *
   * Flat properties plus, for grouped traces, the union of the per-part
   * attribute keys (_part_attrs), internal _* keys excluded.
   *
   * @param object $trace
   *   The trace entity.
   *
   * @return string[]
   *   Sorted attribute names (max 20).
   */
  protected function traceLabelKeys(object $trace): array {
    try {
      $raw = (string) ($trace->get('attrs')->value ?? '');
    }
    catch (\Exception) {
      return [];
    }
    if ($raw === '') {
      return [];
    }
    $attrs = json_decode($raw, TRUE);
    if (!is_array($attrs)) {
      return [];
    }
    $keys = [];
    foreach ($attrs as $key => $value) {
      $key = (string) $key;
      if ($key !== '' && $key[0] !== '_') {
        $keys[$key] = TRUE;
      }
    }
    if (isset($attrs['_part_attrs']) && is_array($attrs['_part_attrs'])) {
      foreach ($attrs['_part_attrs'] as $part) {
        if (!is_array($part)) {
          continue;
        }
        foreach ($part as $key => $value) {
          $key = (string) $key;
          if ($key !== '' && $key[0] !== '_') {
            $keys[$key] = TRUE;
          }
        }
      }
    }
    $names = array_keys($keys);
    sort($names);
    return array_slice($names, 0, 20);
  }

  /**
   * Reads the 'leaflet_edit' settings of the bundle Default display.
   *
   * Looks up the first leaflet_edit_formatter component on the bundle
   * default view display (normally field_geofile_traces).
   *
   * @return array
   *   The display settings, or an empty array when unavailable.
   */
  protected function getDisplayLeafletEditSettings(): array {
    try {
      $entityTypeId = $this->fieldDefinition->getTargetEntityTypeId();
      $bundle = method_exists($this->fieldDefinition, 'getTargetBundle') ? $this->fieldDefinition->getTargetBundle() : NULL;
      if ($entityTypeId !== 'node' || !$bundle) {
        return [];
      }
      $display = $this->entityTypeManager
        ->getStorage('entity_view_display')
        ->load('node.' . $bundle . '.default');
      if (!$display) {
        return [];
      }
      foreach ($display->getComponents() as $component) {
        if (($component['type'] ?? '') === 'leaflet_edit_formatter' && isset($component['settings']['leaflet_edit']) && is_array($component['settings']['leaflet_edit'])) {
          return $component['settings']['leaflet_edit'];
        }
      }
    }
    catch (\Exception) {
    }
    return [];
  }

}
