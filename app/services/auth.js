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

  refreshPromise = null;

  remember(key, value) {
    this[key] = value;
    localStorage.setItem(key, value);
  }

  revive() {
    this.rt = localStorage.getItem('rt');
    this.at = localStorage.getItem('at');
  }

  // Request a new access and refresh token from the backend.
  async refresh() {
    if (this.refreshPromise) {
      // Suppose 3 requests are sent at once, the first one to return the 401 access-token-expired will 
      // start the refresh Promise. The other 2 will wait for the same Promise.
      return this.refreshPromise;
    }
    
    // To prevent multiple refresh request to run at the same time, we keep track of the Promise.
    this.refreshPromise = this.requestRefresh();

    try {
      await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  async requestRefresh() {
    const url = `${this.api.host}/v1/auth/sessions/refresh`;
    const response = await fetch(
      new Request(url, {
        method: 'POST',
        mode: 'cors',
        headers: new Headers(this.api.headers),
        body: JSON.stringify({ refresh_token: this.rt })
      })
    );

    if (response.status !== 200) {
      console.error('unable to get access token');
      throw new Error('unable to get access token');
    }

    const body = await response.json();

    this.remember('rt', body.rt);
    this.remember('at', body.at);
  }

  get hasExpired() {
    if (!this.rt) return true;
    if (!this.at) return true;
    if (!this.exp) return true;

    return Date.now() >= new Date(this.exp).getTime();
  }

  async retrieveAuthUser() {
    const url = `${this.api.host}/v1/auth/user?include=person`;
    const request = new Request(url, {
      method: 'GET',
      mode: 'cors',
      headers: new Headers(this.api.headers)
    });
    const response = await fetch(request);

    if (response.status !== 200) {
      console.error('unable to get auth user');
      return this.reset();
    }

    const payload = await response.json();

    // Serialise the data and store
    this.store.pushPayload(payload);

    // Find the stored user record and set it onto the auth service for global use
    this.user = this.store.peekRecord('user', payload.data.id);
  }

  @action
  reset(doTransition = true) {
    console.error('reset and redirect');
    if (this.rt) {
      const url = `${this.api.host}/v1/auth/sessions/current`;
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
