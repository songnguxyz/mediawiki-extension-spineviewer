<?php

namespace MediaWiki\Extension\SpineViewer\Api;

use MediaWiki\Api\ApiBase;
use MediaWiki\Api\ApiMain;
use MediaWiki\Api\ApiResult;
use MediaWiki\Extension\SpineViewer\SpineUploader;
use Wikimedia\ParamValidator\ParamValidator;

/**
 * action=spineupload: check and save a set of Spine files from the upload stash.
 */
class ApiSpineUpload extends ApiBase {

	public function __construct( ApiMain $main, string $name, private SpineUploader $uploader ) {
		parent::__construct( $main, $name );
	}

	public function execute() {
		$this->checkUserRightsAny( 'spine-upload' );
		$p = $this->extractRequestParams();
		$user = $this->getUser();
		$names = $p['filenames'] ?? [];
		if ( $p['step'] === 'discard' ) {
			$removed = $this->uploader->discard( $user, $p['filekeys'] );
			ApiResult::setIndexedTagName( $removed, 'filekey' );
			$this->getResult()->addValue( null, $this->getModuleName(), [ 'discarded' => $removed ] );
			return;
		}
		foreach ( [ 'game', 'character' ] as $required ) {
			if ( ( $p[$required] ?? '' ) === '' ) {
				$this->dieWithError( [ 'apierror-missingparam', $required ] );
			}
		}
		if ( $p['step'] === 'check' ) {
			$result = $this->uploader->check(
				$user, $p['filekeys'], $p['game'], $p['character'], $p['set'], $p['name'], $names
			);
		} else {
			$result = $this->uploader->save(
				$user, $p['filekeys'], $p['game'], $p['character'], $p['set'], $p['name'],
				$p['license'] ?? '', $names
			);
		}
		foreach ( [ 'reasons', 'warnings' ] as $list ) {
			if ( isset( $result[$list] ) ) {
				$result[$list] = array_map(
					fn ( $msg ) => $msg->setContext( $this->getContext() )->text(),
					$result[$list]
				);
			}
		}
		$tags = [ 'reasons' => 'reason', 'warnings' => 'warning', 'files' => 'file', 'existing' => 'file', 'unused' => 'file' ];
		foreach ( $tags as $list => $tag ) {
			if ( is_array( $result[$list] ?? null ) ) {
				// @phan-suppress-next-line PhanTypeMismatchArgumentNullable
				ApiResult::setIndexedTagName( $result[$list], $tag );
			}
		}
		$this->getResult()->addValue( null, $this->getModuleName(), $result );
	}

	/** @inheritDoc */
	public function mustBePosted() {
		return true;
	}

	/** @inheritDoc */
	public function isWriteMode() {
		return true;
	}

	/** @inheritDoc */
	public function needsToken() {
		return 'csrf';
	}

	/** @inheritDoc */
	public function getAllowedParams() {
		return [
			'step' => [
				ParamValidator::PARAM_TYPE => [ 'check', 'save', 'discard' ],
				ParamValidator::PARAM_REQUIRED => true,
			],
			'filekeys' => [
				ParamValidator::PARAM_TYPE => 'string',
				ParamValidator::PARAM_ISMULTI => true,
				ParamValidator::PARAM_REQUIRED => true,
			],
			'filenames' => [
				ParamValidator::PARAM_TYPE => 'string',
				ParamValidator::PARAM_ISMULTI => true,
			],
			// Required for check and save, see execute()
			'game' => [ ParamValidator::PARAM_TYPE => 'string' ],
			'character' => [ ParamValidator::PARAM_TYPE => 'string' ],
			'set' => [ ParamValidator::PARAM_TYPE => 'string', ParamValidator::PARAM_DEFAULT => 'default' ],
			'name' => [ ParamValidator::PARAM_TYPE => 'string' ],
			'license' => [ ParamValidator::PARAM_TYPE => 'string' ],
		];
	}

	/** @inheritDoc */
	protected function getExamplesMessages() {
		return [
			'action=spineupload&step=check&filekeys=abc.def.1.|ghi.jkl.1.png&game=Crk&character=Pure+Vanilla+Cookie'
				=> 'apihelp-spineupload-example-check',
			'action=spineupload&step=discard&filekeys=abc.def.1.|ghi.jkl.1.png'
				=> 'apihelp-spineupload-example-discard',
		];
	}
}
