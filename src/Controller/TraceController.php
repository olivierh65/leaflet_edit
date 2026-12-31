<?php

declare(strict_types=1);

namespace Drupal\leaflet_edit\Controller;

use Drupal\Core\Controller\ControllerBase;
use Drupal\geofile_field\Entity\GeofileTrace;
use Drupal\geofile_field\Service\TraceManager;
use Drupal\node\NodeInterface;
use Symfony\Component\DependencyInjection\ContainerInterface;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

/**
 * HTTP layer for the map editor's Geofile trace endpoints.
 *
 * All data/business logic lives in geofile_field's TraceManager. This
 * controller only reads the Request, delegates to the manager and builds
 * the response. URLs are unchanged (/leaflet-edit/...).
 */
class TraceController extends ControllerBase {

  /**
   * Default page size for editable traces.
   */
  public const PAGE_SIZE_TRACES = TraceManager::PAGE_SIZE_TRACES;

  /**
   * Default page size for background layers.
   */
  public const PAGE_SIZE_BACKGROUND = TraceManager::PAGE_SIZE_BACKGROUND;

  /**
   * Maximum page size accepted on any endpoint.
   */
  public const PAGE_SIZE_MAX = TraceManager::PAGE_SIZE_MAX;

  public function __construct(
    protected TraceManager $traceManager,
  ) {}

  /**
   * {@inheritdoc}
   */
  public static function create(ContainerInterface $container): static {
    return new static(
      $container->get('geofile_field.trace_manager'),
    );
  }

  /**
   * Returns editable traces of a map node as GeoJSON FeatureCollection.
   */
  public function traces(Request $request, NodeInterface $node): JsonResponse {
    return $this->collection($request, $node, GeofileTrace::KIND_TRACE, self::PAGE_SIZE_TRACES);
  }

  /**
   * Returns background entities of a map node as GeoJSON (readonly).
   */
  public function background(Request $request, NodeInterface $node): JsonResponse {
    return $this->collection($request, $node, GeofileTrace::KIND_BACKGROUND, self::PAGE_SIZE_BACKGROUND);
  }

  /**
   * Saves an edited trace geometry (single trace, small payload).
   */
  public function saveTrace(Request $request, int $trace): JsonResponse {
    return $this->runJson(function () use ($request, $trace): JsonResponse {
      $entity = $this->traceManager->saveTrace($trace, [
        'geojson' => $request->request->get('geojson') ?? $request->query->get('geojson'),
        'style' => $request->request->get('style') ?? $request->query->get('style'),
      ]);
      return new JsonResponse([
        'success' => TRUE,
        'trace_id' => (int) $entity->id(),
        'revision_id' => (int) $entity->getRevisionId(),
      ]);
    });
  }

  /**
   * Creates a new trace attached to a map node (drawn on the map).
   */
  public function createTrace(Request $request): JsonResponse {
    return $this->runJson(function () use ($request): JsonResponse {
      $result = $this->traceManager->createTrace(
        $request->request->get('nid') ?? $request->query->get('nid'),
        [
          'geojson' => $request->request->get('geojson') ?? $request->query->get('geojson'),
          'label' => $request->request->get('label') ?? $request->query->get('label') ?? 'Trace',
          'description' => $request->request->get('description') ?? $request->query->get('description') ?? '',
          'trace_date' => $request->request->get('trace_date') ?? $request->query->get('trace_date') ?? '',
          'status' => $request->request->get('status') ?? $request->query->get('status') ?? '',
          'fid' => $request->request->get('fid') ?? $request->query->get('fid'),
          'filename' => $request->request->get('filename') ?? $request->query->get('filename') ?? '',
          'style' => $request->request->get('style') ?? $request->query->get('style'),
        ]
      );
      $trace = $result['trace'];
      $sourceFile = $result['source_file'];
      return new JsonResponse([
        'success' => TRUE,
        'trace_id' => (int) $trace->id(),
        'revision_id' => (int) $trace->getRevisionId(),
        'source_fid' => $sourceFile ? (int) $sourceFile->id() : 0,
        'filename' => $sourceFile ? $sourceFile->getFilename() : '',
        'style' => $result['style'],
      ]);
    });
  }

  /**
   * Returns a CSRF token for an arbitrary leaflet-edit path.
   */
  public function csrfToken(Request $request): JsonResponse {
    $path = (string) $request->query->get('path', '');
    return new JsonResponse([
      'token' => $this->traceManager->getCsrfToken($path),
    ]);
  }

  /**
   * Downloads the archived source file of a trace.
   */
  public function source(int $trace): Response {
    $data = $this->traceManager->getSourceDownloadData($trace);
    $response = new BinaryFileResponse($data['path']);
    $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_ATTACHMENT, $data['filename']);
    $response->headers->set('Cache-Control', 'private, max-age=3600');
    return $response;
  }

  /**
   * Lists the source files attached to a map node with trace counts.
   */
  public function files(Request $request, NodeInterface $node): JsonResponse {
    $result = $this->traceManager->getFilesOverview($node, $this->overrideTargetIds($request));
    return $this->collectionResponse($result);
  }

  /**
   * Lists the traces of one source file attached to a map node.
   */
  public function fileTraces(Request $request, NodeInterface $node, int $file): JsonResponse {
    $result = $this->traceManager->getFileTracesOverview($node, $file, $this->overrideTargetIds($request));
    return $this->collectionResponse($result);
  }

  /**
   * Renames a trace and/or updates its style (name + style editing).
   */
  public function updateTrace(Request $request, int $trace): JsonResponse {
    return $this->runJson(function () use ($request, $trace): JsonResponse {
      $entity = $this->traceManager->updateTrace($trace, [
        'label' => $request->request->get('label') ?? $request->query->get('label'),
        'style' => $request->request->get('style') ?? $request->query->get('style'),
      ]);
      return new JsonResponse([
        'success' => TRUE,
        'trace_id' => (int) $entity->id(),
        'revision_id' => (int) $entity->getRevisionId(),
        'label' => $entity->label(),
      ]);
    });
  }

  /**
   * Builds a paginated GeoJSON collection for one kind + bbox.
   */
  protected function collection(Request $request, NodeInterface $node, string $kind, int $defaultPageSize): JsonResponse {
    $result = $this->traceManager->getTraceCollection(
      $node,
      $kind,
      $request->query->get('bbox'),
      $request->query->get('page', 0),
      $request->query->get('page_size', $defaultPageSize),
      $defaultPageSize,
      $this->overrideTargetIds($request)
    );
    return $this->collectionResponse($result);
  }

  /**
   * Returns the explicit trace id pool (tids query param), or NULL.
   */
  protected function overrideTargetIds(Request $request): ?array {
    if (!$request->query->has('tids')) {
      return NULL;
    }
    return $this->traceManager->parseTargetIds((string) $request->query->get('tids', ''));
  }

  /**
   * Builds a JsonResponse from a manager result and optional cache header.
   */
  protected function collectionResponse(array $result): JsonResponse {
    $response = new JsonResponse($result['payload']);
    if (!empty($result['cache_control'])) {
      $response->headers->set('Cache-Control', (string) $result['cache_control']);
    }
    return $response;
  }

  /**
   * Executes a JSON-producing closure, mapping manager errors to HTTP.
   */
  protected function runJson(callable $callback): JsonResponse {
    try {
      return $callback();
    }
    catch (HttpExceptionInterface $e) {
      throw $e;
    }
    catch (\InvalidArgumentException $e) {
      return new JsonResponse(['success' => FALSE, 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
    }
    catch (\RuntimeException $e) {
      return new JsonResponse(['success' => FALSE, 'message' => $e->getMessage()], Response::HTTP_INTERNAL_SERVER_ERROR);
    }
  }

}
