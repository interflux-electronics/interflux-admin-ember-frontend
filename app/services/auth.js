import Service from '@ember/service';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';

export default class AuthService extends Service {
  @service api;
  @service store;
  @service router;

  @tracked rt;
  @tracked at;
  @tracked user;

  remember(key, value) {
    this[key] = value;
    localStorage.setItem(key, value);
  }

  revive() {
    this.rt = localStorage.getItem('rt');
  }

  @action
  reset(doTransition = true) {
    if (this.rt) {
      const url = `${this.api.host}/v1/auth/refresh-token`;
      const request = new Request(url, {
        method: 'DELETE',
        mode: 'cors',
        headers: new Headers(this.api.headers),
        body: JSON.stringify({ refresh_token: this.rt })
      });
      fetch(request).catch((error) => console.error(error));
    }
    this.rt = null;
    this.at = null;
    this.user = null;
    localStorage.clear();
    this.store.unloadAll();
    if (doTransition) {
      this.router.transitionTo('login');
    }
  }
}
